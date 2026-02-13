/**
 * Vendor Controller
 * Handles vendor CRUD, purchases, and payments
 */
const pool = require('../config/db');
const { successResponse, createdResponse, paginatedResponse, errorResponse } = require('../utils/response');
const { cacheGet, cacheSet, cacheDelPattern } = require('../config/redis');
const { generatePurchaseOrderNumber } = require('../utils/invoiceGenerator');

/**
 * Get all vendors with pagination
 * GET /api/v1/vendors
 */
const getVendors = async (req, res, next) => {
    try {
        const { page = 1, limit = 20, is_active, sort_by = 'created_at', sort_order = 'DESC' } = req.query;
        const offset = (page - 1) * limit;
        const params = [];
        const conditions = [];
        let paramIndex = 1;

        if (is_active !== undefined) {
            conditions.push(`is_active = $${paramIndex++}`);
            params.push(is_active === 'true');
        } else {
            conditions.push(`is_active = $${paramIndex++}`);
            params.push(true);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const allowedSorts = ['vendor_name', 'outstanding_balance', 'created_at'];
        const sortCol = allowedSorts.includes(sort_by) ? sort_by : 'created_at';
        const sortDir = sort_order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const countResult = await pool.query(`SELECT COUNT(*) FROM vendors ${whereClause}`, params);
        const total = parseInt(countResult.rows[0].count);

        params.push(limit, offset);
        const result = await pool.query(
            `SELECT * FROM vendors ${whereClause} ORDER BY ${sortCol} ${sortDir} LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
            params
        );

        return paginatedResponse(res, result.rows, {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            totalPages: Math.ceil(total / limit),
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Get single vendor
 * GET /api/v1/vendors/:id
 */
const getVendor = async (req, res, next) => {
    try {
        const { id } = req.params;

        const cached = await cacheGet(`vendor:${id}`);
        if (cached) return successResponse(res, cached);

        const result = await pool.query('SELECT * FROM vendors WHERE vendor_id = $1', [id]);

        if (result.rows.length === 0) {
            return errorResponse(res, 'Vendor not found', 404);
        }

        await cacheSet(`vendor:${id}`, result.rows[0], 300);

        return successResponse(res, result.rows[0]);
    } catch (error) {
        next(error);
    }
};

/**
 * Create new vendor
 * POST /api/v1/vendors
 */
const createVendor = async (req, res, next) => {
    try {
        const {
            vendor_name, business_name, gst_number, email, phone,
            address, city, state, pincode, payment_terms, credit_limit, notes,
        } = req.body;

        // Convert empty strings to null to avoid DB constraint issues
        const clean = (v) => (v === '' || v === undefined) ? null : v;

        const result = await pool.query(
            `INSERT INTO vendors (vendor_name, business_name, gst_number, email, phone, address, city, state, pincode, payment_terms, credit_limit, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
            [vendor_name, clean(business_name), clean(gst_number), clean(email), phone, clean(address), clean(city), clean(state), clean(pincode), clean(payment_terms), clean(credit_limit) ? parseFloat(credit_limit) : null, clean(notes)]
        );

        await cacheDelPattern('vendor:*');

        return createdResponse(res, result.rows[0], 'Vendor created successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Update vendor
 * PUT /api/v1/vendors/:id
 */
const updateVendor = async (req, res, next) => {
    try {
        const { id } = req.params;
        const {
            vendor_name, business_name, gst_number, email, phone,
            address, city, state, pincode, payment_terms, credit_limit, notes, is_active,
        } = req.body;

        const result = await pool.query(
            `UPDATE vendors SET
        vendor_name = COALESCE($1, vendor_name),
        business_name = COALESCE($2, business_name),
        gst_number = COALESCE($3, gst_number),
        email = COALESCE($4, email),
        phone = COALESCE($5, phone),
        address = COALESCE($6, address),
        city = COALESCE($7, city),
        state = COALESCE($8, state),
        pincode = COALESCE($9, pincode),
        payment_terms = COALESCE($10, payment_terms),
        credit_limit = COALESCE($11, credit_limit),
        notes = COALESCE($12, notes),
        is_active = COALESCE($13, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE vendor_id = $14
      RETURNING *`,
            [vendor_name, business_name, gst_number, email, phone, address, city, state, pincode, payment_terms, credit_limit, notes, is_active, id]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Vendor not found', 404);
        }

        await cacheDelPattern('vendor:*');

        return successResponse(res, result.rows[0], 'Vendor updated successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Delete vendor (soft delete)
 * DELETE /api/v1/vendors/:id
 */
const deleteVendor = async (req, res, next) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            'UPDATE vendors SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE vendor_id = $1 RETURNING vendor_id',
            [id]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Vendor not found', 404);
        }

        await cacheDelPattern('vendor:*');

        return successResponse(res, null, 'Vendor deleted successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Get vendor purchase/payment history
 * GET /api/v1/vendors/:id/history
 */
const getVendorHistory = async (req, res, next) => {
    try {
        const { id } = req.params;

        const purchases = await pool.query(
            `SELECT * FROM vendor_purchases WHERE vendor_id = $1 ORDER BY purchase_date DESC LIMIT 50`,
            [id]
        );

        const payments = await pool.query(
            `SELECT * FROM vendor_payments WHERE vendor_id = $1 ORDER BY payment_date DESC LIMIT 50`,
            [id]
        );

        return successResponse(res, {
            purchases: purchases.rows,
            payments: payments.rows,
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Get vendor purchases
 * GET /api/v1/vendors/:id/purchases
 */
const getVendorPurchases = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        const countResult = await pool.query(
            'SELECT COUNT(*) FROM vendor_purchases WHERE vendor_id = $1', [id]
        );
        const total = parseInt(countResult.rows[0].count);

        const result = await pool.query(
            `SELECT vp.*, 
              json_agg(json_build_object(
                'item_name', vpi.item_name,
                'quantity', vpi.quantity,
                'unit_price', vpi.unit_price,
                'line_total', vpi.line_total
              )) as items
       FROM vendor_purchases vp
       LEFT JOIN vendor_purchase_items vpi ON vp.purchase_id = vpi.purchase_id
       WHERE vp.vendor_id = $1
       GROUP BY vp.purchase_id
       ORDER BY vp.purchase_date DESC
       LIMIT $2 OFFSET $3`,
            [id, limit, offset]
        );

        return paginatedResponse(res, result.rows, {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            totalPages: Math.ceil(total / limit),
        });
    } catch (error) {
        next(error);
    }
};

/**
 * Get vendor payments
 * GET /api/v1/vendors/:id/payments
 */
const getVendorPayments = async (req, res, next) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            'SELECT * FROM vendor_payments WHERE vendor_id = $1 ORDER BY payment_date DESC',
            [id]
        );

        return successResponse(res, result.rows);
    } catch (error) {
        next(error);
    }
};

/**
 * Create vendor purchase
 * POST /api/v1/vendors/:id/purchases
 */
const createVendorPurchase = async (req, res, next) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const { items, invoice_number, due_date, notes } = req.body;

        await client.query('BEGIN');

        // Calculate totals
        let subtotal = 0;
        let totalGst = 0;

        const processedItems = items.map((item) => {
            const lineSubtotal = item.unit_price * item.quantity;
            const gstAmount = (lineSubtotal * (item.gst_rate || 18)) / 100;
            const lineTotal = lineSubtotal + gstAmount;

            subtotal += lineSubtotal;
            totalGst += gstAmount;

            return { ...item, lineSubtotal, gstAmount, lineTotal };
        });

        const totalAmount = subtotal + totalGst;
        const poNumber = await generatePurchaseOrderNumber();

        // Create purchase record
        const purchaseResult = await client.query(
            `INSERT INTO vendor_purchases (vendor_id, purchase_order_number, invoice_number, subtotal, gst_amount, total_amount, amount_due, due_date, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
            [id, poNumber, invoice_number, subtotal, totalGst, totalAmount, totalAmount, due_date, notes, req.user.userId]
        );

        // Insert purchase items and update stock
        for (const item of processedItems) {
            await client.query(
                `INSERT INTO vendor_purchase_items (purchase_id, item_id, item_name, quantity, unit_price, gst_rate, gst_amount, line_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [purchaseResult.rows[0].purchase_id, item.item_id, item.item_name, item.quantity, item.unit_price, item.gst_rate || 18, item.gstAmount, item.lineTotal]
            );

            // Update inventory stock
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
           VALUES ($1, 'purchase', $2, $3, $4, $5, 'vendor_purchase', $6, $7)`,
                    [item.item_id, item.quantity, previousStock, newStock, purchaseResult.rows[0].purchase_id, req.user.userId, `Purchase from vendor`]
                );
            }
        }

        // Update vendor outstanding balance
        await client.query(
            'UPDATE vendors SET outstanding_balance = outstanding_balance + $1, updated_at = CURRENT_TIMESTAMP WHERE vendor_id = $2',
            [totalAmount, id]
        );

        await client.query('COMMIT');

        await cacheDelPattern('vendor:*');
        await cacheDelPattern('item:*');

        return createdResponse(res, purchaseResult.rows[0], 'Purchase created successfully');
    } catch (error) {
        await client.query('ROLLBACK');
        next(error);
    } finally {
        client.release();
    }
};

/**
 * Record vendor payment
 * POST /api/v1/vendors/:id/payments
 */
const createVendorPayment = async (req, res, next) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const { amount, payment_method, purchase_id, reference_number, notes } = req.body;

        await client.query('BEGIN');

        // Record payment
        const paymentResult = await client.query(
            `INSERT INTO vendor_payments (vendor_id, purchase_id, amount, payment_method, reference_number, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
            [id, purchase_id, amount, payment_method, reference_number, notes, req.user.userId]
        );

        // Update vendor outstanding balance
        await client.query(
            'UPDATE vendors SET outstanding_balance = outstanding_balance - $1, updated_at = CURRENT_TIMESTAMP WHERE vendor_id = $2',
            [amount, id]
        );

        // Update purchase payment status if linked to specific purchase
        if (purchase_id) {
            await client.query(
                `UPDATE vendor_purchases SET 
          amount_paid = amount_paid + $1, 
          amount_due = amount_due - $1,
          payment_status = CASE 
            WHEN amount_due - $1 <= 0 THEN 'paid'
            WHEN amount_paid + $1 > 0 THEN 'partial'
            ELSE payment_status
          END,
          updated_at = CURRENT_TIMESTAMP
        WHERE purchase_id = $2`,
                [amount, purchase_id]
            );
        }

        await client.query('COMMIT');

        await cacheDelPattern('vendor:*');

        return createdResponse(res, paymentResult.rows[0], 'Payment recorded successfully');
    } catch (error) {
        await client.query('ROLLBACK');
        next(error);
    } finally {
        client.release();
    }
};

module.exports = {
    getVendors,
    getVendor,
    createVendor,
    updateVendor,
    deleteVendor,
    getVendorHistory,
    getVendorPurchases,
    getVendorPayments,
    createVendorPurchase,
    createVendorPayment,
};
