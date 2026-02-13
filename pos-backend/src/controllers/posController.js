/**
 * POS (Point of Sale) Controller
 * Handles transactions, cart calculations, payments, and refunds
 */
const pool = require('../config/db');
const { successResponse, createdResponse, errorResponse } = require('../utils/response');
const { calculateTransaction } = require('../utils/gstCalculator');
const { generateInvoiceNumber } = require('../utils/invoiceGenerator');
const razorpayService = require('../services/razorpayService');
const whatsappService = require('../services/whatsappService');
const { generateInvoicePDF } = require('../services/pdfService');
const { cacheDelPattern } = require('../config/redis');

/**
 * Create a new transaction (sale)
 * POST /api/v1/pos/transactions
 */
const createTransaction = async (req, res, next) => {
    const client = await pool.connect();

    // Debug logging
    console.log('📝 createTransaction Payload:', JSON.stringify(req.body, null, 2));

    try {
        const {
            customer_id,
            items,
            payment_method,
            cart_discount_percentage = 0,
            notes,
            razorpay_payment_id,
            razorpay_order_id,
        } = req.body;

        if (!items || items.length === 0) {
            return errorResponse(res, 'Cart is empty', 400);
        }

        await client.query('BEGIN');

        // Get business settings
        const businessResult = await client.query('SELECT * FROM business_settings LIMIT 1');
        if (businessResult.rows.length === 0) {
            return errorResponse(res, 'Business settings not configured', 500);
        }
        const business = businessResult.rows[0];

        // Get customer state for GST calculation
        let customerState = business.state_code; // Default to same state
        if (customer_id) {
            const customerResult = await client.query(
                'SELECT state FROM customers WHERE customer_id = $1',
                [customer_id]
            );
            if (customerResult.rows.length > 0 && customerResult.rows[0].state) {
                customerState = customerResult.rows[0].state;
            }
        }

        // Validate and enrich items with database info
        const enrichedItems = [];
        for (const item of items) {
            const itemResult = await client.query(
                'SELECT * FROM inventory_items WHERE item_id = $1 AND is_active = true',
                [item.item_id]
            );

            if (itemResult.rows.length === 0) {
                await client.query('ROLLBACK');
                return errorResponse(res, `Item not found: ${item.item_id}`, 404);
            }

            const dbItem = itemResult.rows[0];

            if (dbItem.current_stock < item.quantity) {
                await client.query('ROLLBACK');
                return errorResponse(res, `Insufficient stock for ${dbItem.item_name}. Available: ${dbItem.current_stock}`, 400);
            }

            enrichedItems.push({
                ...item,
                item_name: dbItem.item_name,
                unitPrice: parseFloat(dbItem.selling_price),
                mrp: parseFloat(dbItem.mrp),
                quantity: item.quantity,
                discountPercentage: item.discount_percentage || parseFloat(dbItem.discount_percentage),
                gstRate: parseFloat(dbItem.gst_rate),
                hsn_code: dbItem.hsn_code,
                current_stock: dbItem.current_stock,
            });
        }

        // Calculate GST and totals
        const calculation = calculateTransaction(
            enrichedItems,
            customerState,
            business.state_code,
            cart_discount_percentage
        );

        // Generate invoice number
        const invoiceNumber = await generateInvoiceNumber();

        // Determine payment status
        let paymentStatus = 'completed';
        if (payment_method === 'razorpay' && !razorpay_payment_id) {
            paymentStatus = 'pending';
        }

        // Create transaction record
        const transactionResult = await client.query(
            `INSERT INTO transactions (
        invoice_number, customer_id, cashier_id, subtotal, discount_amount,
        taxable_amount, cgst_amount, sgst_amount, igst_amount, total_gst,
        total_amount, payment_method, payment_status, razorpay_payment_id, razorpay_order_id, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      RETURNING *`,
            [
                invoiceNumber, customer_id, req.user.userId,
                calculation.subtotal, calculation.discountAmount,
                calculation.taxableAmount, calculation.cgstAmount, calculation.sgstAmount,
                calculation.igstAmount, calculation.totalGst, calculation.totalAmount,
                payment_method, paymentStatus, razorpay_payment_id, razorpay_order_id, notes,
            ]
        );

        const transaction = transactionResult.rows[0];

        // Insert transaction items and update stock
        for (let i = 0; i < enrichedItems.length; i++) {
            const item = enrichedItems[i];
            const lineCalc = calculation.lineItems[i];

            // Insert line item
            await client.query(
                `INSERT INTO transaction_items (
          transaction_id, item_id, item_name, quantity, unit_price, mrp,
          discount_percentage, discount_amount, taxable_amount, gst_rate, gst_amount, line_total, hsn_code
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
                [
                    transaction.transaction_id, item.item_id, item.item_name, item.quantity,
                    lineCalc.unitPrice, item.mrp, lineCalc.discountPercentage,
                    lineCalc.discountAmount, lineCalc.taxableAmount, lineCalc.gstRate,
                    lineCalc.gstAmount, lineCalc.lineTotal, item.hsn_code,
                ]
            );

            // Update stock
            const newStock = item.current_stock - item.quantity;
            await client.query(
                'UPDATE inventory_items SET current_stock = $1, updated_at = CURRENT_TIMESTAMP WHERE item_id = $2',
                [newStock, item.item_id]
            );

            // Record stock movement
            await client.query(
                `INSERT INTO stock_movements (item_id, movement_type, quantity, previous_stock, new_stock, reference_id, reference_type, user_id, notes)
         VALUES ($1, 'sale', $2, $3, $4, $5, 'transaction', $6, $7)`,
                [item.item_id, item.quantity, item.current_stock, newStock, transaction.transaction_id, req.user.userId, `Sale: ${invoiceNumber}`]
            );

            // Check for low stock alert
            if (newStock <= (await getMinStockLevel(client, item.item_id))) {
                await client.query(
                    `INSERT INTO notifications (title, message, type, reference_id, reference_type)
           VALUES ($1, $2, 'low_stock', $3, 'inventory_item')`,
                    [`Low Stock: ${item.item_name}`, `${item.item_name} stock is now at ${newStock} units`, item.item_id]
                );
            }
        }

        // Update customer purchase history
        if (customer_id) {
            await client.query(
                `UPDATE customers SET 
          total_purchases = total_purchases + $1,
          loyalty_points = loyalty_points + $2,
          last_purchase_date = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
        WHERE customer_id = $3`,
                [calculation.totalAmount, Math.floor(calculation.totalAmount / 100), customer_id]
            );
        }

        await client.query('COMMIT');

        // Send WhatsApp invoice (async, non-blocking)
        if (customer_id) {
            const customerResult = await pool.query(
                'SELECT phone FROM customers WHERE customer_id = $1',
                [customer_id]
            );
            if (customerResult.rows.length > 0 && customerResult.rows[0].phone) {
                whatsappService.sendInvoice(customerResult.rows[0].phone, {
                    invoiceNumber,
                    date: transaction.transaction_date,
                    itemCount: items.length,
                    subtotal: calculation.subtotal,
                    totalGst: calculation.totalGst,
                    totalAmount: calculation.totalAmount,
                    paymentMethod: payment_method,
                    paymentStatus,
                }).catch(err => console.error('WhatsApp send error:', err.message));
            }
        }

        await cacheDelPattern('item:*');
        await cacheDelPattern('customer:*');

        return createdResponse(res, {
            ...transaction,
            items: calculation.lineItems,
            calculation,
        }, 'Transaction created successfully');
    } catch (error) {
        await client.query('ROLLBACK');
        next(error);
    } finally {
        client.release();
    }
};

// Helper to get minimum stock level
const getMinStockLevel = async (client, itemId) => {
    const result = await client.query(
        'SELECT minimum_stock_level FROM inventory_items WHERE item_id = $1',
        [itemId]
    );
    return result.rows.length > 0 ? result.rows[0].minimum_stock_level : 10;
};

/**
 * Get transaction by ID
 * GET /api/v1/pos/transactions/:id
 */
const getTransaction = async (req, res, next) => {
    try {
        const { id } = req.params;

        const transactionResult = await pool.query(
            `SELECT t.*, u.full_name as cashier_name
       FROM transactions t
       JOIN users u ON t.cashier_id = u.user_id
       WHERE t.transaction_id = $1`,
            [id]
        );

        if (transactionResult.rows.length === 0) {
            return errorResponse(res, 'Transaction not found', 404);
        }

        const transaction = transactionResult.rows[0];

        // Get line items
        const itemsResult = await pool.query(
            'SELECT * FROM transaction_items WHERE transaction_id = $1',
            [id]
        );

        // Get customer info if exists
        let customer = null;
        if (transaction.customer_id) {
            const customerResult = await pool.query(
                'SELECT customer_id, full_name, email, phone, address, city, state FROM customers WHERE customer_id = $1',
                [transaction.customer_id]
            );
            customer = customerResult.rows[0] || null;
        }

        return successResponse(res, {
            ...transaction,
            items: itemsResult.rows,
            customer,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Get all transactions with pagination
 * GET /api/v1/pos/transactions
 */
const getTransactions = async (req, res, next) => {
    try {
        const {
            page = 1, limit = 20,
            start_date, end_date,
            payment_method, payment_status,
            cashier_id,
        } = req.query;

        const offset = (page - 1) * limit;
        const params = [];
        const conditions = [];
        let paramIndex = 1;

        if (start_date) {
            conditions.push(`t.transaction_date >= $${paramIndex++}`);
            params.push(start_date);
        }

        if (end_date) {
            conditions.push(`t.transaction_date <= $${paramIndex++}`);
            params.push(end_date);
        }

        if (payment_method) {
            conditions.push(`t.payment_method = $${paramIndex++}`);
            params.push(payment_method);
        }

        if (payment_status) {
            conditions.push(`t.payment_status = $${paramIndex++}`);
            params.push(payment_status);
        }

        if (cashier_id) {
            conditions.push(`t.cashier_id = $${paramIndex++}`);
            params.push(cashier_id);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        const countResult = await pool.query(
            `SELECT COUNT(*) FROM transactions t ${whereClause}`, params
        );
        const total = parseInt(countResult.rows[0].count);

        params.push(limit, offset);
        const result = await pool.query(
            `SELECT t.*, u.full_name as cashier_name, c.full_name as customer_name
       FROM transactions t
       JOIN users u ON t.cashier_id = u.user_id
       LEFT JOIN customers c ON t.customer_id = c.customer_id
       ${whereClause}
       ORDER BY t.transaction_date DESC
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
            params
        );

        return paginatedResponse(res, result.rows, {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            totalPages: Math.ceil(total / limit),
        }, 'Transactions fetched successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Calculate cart totals (preview before transaction)
 * GET /api/v1/pos/cart/calculate
 */
const calculateCart = async (req, res, next) => {
    try {
        const { items, customer_id, cart_discount_percentage = 0 } = req.body;

        if (!items || items.length === 0) {
            return errorResponse(res, 'Cart is empty', 400);
        }

        // Get business settings
        const businessResult = await pool.query('SELECT state_code FROM business_settings LIMIT 1');
        const businessState = businessResult.rows[0]?.state_code || '27';

        // Get customer state
        let customerState = businessState;
        if (customer_id) {
            const customerResult = await pool.query(
                'SELECT state FROM customers WHERE customer_id = $1',
                [customer_id]
            );
            if (customerResult.rows.length > 0 && customerResult.rows[0].state) {
                customerState = customerResult.rows[0].state;
            }
        }

        // Enrich items
        const enrichedItems = [];
        for (const item of items) {
            const itemResult = await pool.query(
                'SELECT item_id, item_name, selling_price, mrp, discount_percentage, gst_rate, current_stock FROM inventory_items WHERE item_id = $1 AND is_active = true',
                [item.item_id]
            );

            if (itemResult.rows.length === 0) {
                return errorResponse(res, `Item not found: ${item.item_id}`, 404);
            }

            const dbItem = itemResult.rows[0];

            if (dbItem.current_stock < item.quantity) {
                return errorResponse(res, `Insufficient stock for ${dbItem.item_name}. Available: ${dbItem.current_stock}`, 400);
            }

            enrichedItems.push({
                item_id: dbItem.item_id,
                item_name: dbItem.item_name,
                unitPrice: parseFloat(dbItem.selling_price),
                mrp: parseFloat(dbItem.mrp),
                quantity: item.quantity,
                discountPercentage: item.discount_percentage || parseFloat(dbItem.discount_percentage),
                gstRate: parseFloat(dbItem.gst_rate),
                available_stock: dbItem.current_stock,
            });
        }

        const calculation = calculateTransaction(
            enrichedItems,
            customerState,
            businessState,
            cart_discount_percentage
        );

        return successResponse(res, {
            items: enrichedItems.map((item, i) => ({
                ...item,
                ...calculation.lineItems[i],
            })),
            ...calculation,
        }, 'Cart calculated successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Create Razorpay order
 * POST /api/v1/pos/payment/razorpay/create-order
 */
const createRazorpayOrder = async (req, res, next) => {
    try {
        const { amount, invoice_number, transaction_id } = req.body;

        if (!amount || amount <= 0) {
            return errorResponse(res, 'Invalid amount', 400);
        }

        const order = await razorpayService.createOrder(amount, invoice_number || 'order', {
            transaction_id: transaction_id || '',
        });

        return successResponse(res, order, 'Razorpay order created');
    } catch (error) {
        next(error);
    }
};

/**
 * Verify Razorpay payment
 * POST /api/v1/pos/payment/razorpay/verify
 */
const verifyRazorpayPayment = async (req, res, next) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, transaction_id } = req.body;

        const isValid = razorpayService.verifyPayment(
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        );

        if (!isValid) {
            // Update transaction to failed
            if (transaction_id) {
                await pool.query(
                    "UPDATE transactions SET payment_status = 'failed' WHERE transaction_id = $1",
                    [transaction_id]
                );
            }
            return errorResponse(res, 'Payment verification failed', 400);
        }

        // Update transaction
        if (transaction_id) {
            await pool.query(
                `UPDATE transactions SET 
          payment_status = 'completed', 
          razorpay_payment_id = $1, 
          razorpay_order_id = $2 
        WHERE transaction_id = $3`,
                [razorpay_payment_id, razorpay_order_id, transaction_id]
            );
        }

        return successResponse(res, {
            verified: true,
            razorpay_payment_id,
            razorpay_order_id,
        }, 'Payment verified successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Process refund
 * POST /api/v1/pos/transactions/:id/refund
 */
const refundTransaction = async (req, res, next) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const { reason } = req.body;

        await client.query('BEGIN');

        // Get transaction
        const txnResult = await client.query(
            'SELECT * FROM transactions WHERE transaction_id = $1',
            [id]
        );

        if (txnResult.rows.length === 0) {
            return errorResponse(res, 'Transaction not found', 404);
        }

        const transaction = txnResult.rows[0];

        if (transaction.payment_status === 'refunded') {
            return errorResponse(res, 'Transaction already refunded', 400);
        }

        // Get transaction items and restore stock
        const itemsResult = await client.query(
            'SELECT * FROM transaction_items WHERE transaction_id = $1',
            [id]
        );

        for (const item of itemsResult.rows) {
            const currentItem = await client.query(
                'SELECT current_stock FROM inventory_items WHERE item_id = $1',
                [item.item_id]
            );

            if (currentItem.rows.length > 0) {
                const previousStock = currentItem.rows[0].current_stock;
                const newStock = previousStock + item.quantity;

                await client.query(
                    'UPDATE inventory_items SET current_stock = $1, updated_at = CURRENT_TIMESTAMP WHERE item_id = $2',
                    [newStock, item.item_id]
                );

                await client.query(
                    `INSERT INTO stock_movements (item_id, movement_type, quantity, previous_stock, new_stock, reference_id, reference_type, user_id, notes)
           VALUES ($1, 'return', $2, $3, $4, $5, 'transaction', $6, $7)`,
                    [item.item_id, item.quantity, previousStock, newStock, id, req.user.userId, `Refund: ${transaction.invoice_number}. Reason: ${reason || 'N/A'}`]
                );
            }
        }

        // Process Razorpay refund if applicable
        if (transaction.razorpay_payment_id) {
            try {
                await razorpayService.issueRefund(
                    transaction.razorpay_payment_id,
                    parseFloat(transaction.total_amount)
                );
            } catch (err) {
                console.error('Razorpay refund error:', err.message);
            }
        }

        // Update transaction status
        await client.query(
            "UPDATE transactions SET payment_status = 'refunded', notes = COALESCE(notes, '') || $1 WHERE transaction_id = $2",
            [`\nRefund reason: ${reason || 'N/A'}`, id]
        );

        // Reverse customer loyalty points
        if (transaction.customer_id) {
            await client.query(
                `UPDATE customers SET 
          total_purchases = GREATEST(total_purchases - $1, 0),
          loyalty_points = GREATEST(loyalty_points - $2, 0),
          updated_at = CURRENT_TIMESTAMP
        WHERE customer_id = $3`,
                [parseFloat(transaction.total_amount), Math.floor(parseFloat(transaction.total_amount) / 100), transaction.customer_id]
            );
        }

        await client.query('COMMIT');

        await cacheDelPattern('item:*');
        await cacheDelPattern('customer:*');

        return successResponse(res, null, 'Transaction refunded successfully');
    } catch (error) {
        await client.query('ROLLBACK');
        next(error);
    } finally {
        client.release();
    }
};

/**
 * Get invoice PDF
 * GET /api/v1/pos/transactions/:id/invoice
 */
const getInvoicePDF = async (req, res, next) => {
    try {
        const { id } = req.params;

        // Get transaction with items
        const txnResult = await pool.query(
            'SELECT * FROM transactions WHERE transaction_id = $1',
            [id]
        );

        if (txnResult.rows.length === 0) {
            return errorResponse(res, 'Transaction not found', 404);
        }

        const transaction = txnResult.rows[0];

        const itemsResult = await pool.query(
            'SELECT * FROM transaction_items WHERE transaction_id = $1',
            [id]
        );

        // Get customer
        let customer = null;
        if (transaction.customer_id) {
            const customerResult = await pool.query(
                'SELECT full_name, phone, email, address, city, state FROM customers WHERE customer_id = $1',
                [transaction.customer_id]
            );
            customer = customerResult.rows[0] || null;
        }

        // Get business settings
        const businessResult = await pool.query('SELECT * FROM business_settings LIMIT 1');
        const business = businessResult.rows[0];

        const pdfBuffer = await generateInvoicePDF(
            { ...transaction, items: itemsResult.rows, customer },
            business
        );

        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `inline; filename="${transaction.invoice_number}.pdf"`,
            'Content-Length': pdfBuffer.length,
        });

        return res.send(pdfBuffer);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createTransaction,
    getTransaction,
    getTransactions,
    calculateCart,
    createRazorpayOrder,
    verifyRazorpayPayment,
    refundTransaction,
    getInvoicePDF,
};
