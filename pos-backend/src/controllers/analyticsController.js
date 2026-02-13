/**
 * Analytics & Reports Controller
 * Provides sales, inventory, vendor, and customer analytics with export capabilities
 */
const pool = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { cacheGet, cacheSet } = require('../config/redis');
const ExcelJS = require('exceljs');
const { createObjectCsvStringifier } = require('csv-writer');
const { generateInvoicePDF } = require('../services/pdfService');

/**
 * Sales Analytics
 * GET /api/v1/analytics/sales
 */
const getSalesAnalytics = async (req, res, next) => {
    try {
        const { start_date, end_date, group_by = 'day' } = req.query;

        let dateFilter = '';
        const params = [];

        if (start_date && end_date) {
            dateFilter = 'WHERE t.transaction_date >= $1 AND t.transaction_date <= $2 AND t.payment_status = \'completed\'';
            params.push(start_date, end_date);
        } else {
            dateFilter = "WHERE t.transaction_date >= CURRENT_DATE - INTERVAL '30 days' AND t.payment_status = 'completed'";
        }

        // Sales over time
        let groupExpr;
        switch (group_by) {
            case 'hour':
                groupExpr = "DATE_TRUNC('hour', t.transaction_date)";
                break;
            case 'week':
                groupExpr = "DATE_TRUNC('week', t.transaction_date)";
                break;
            case 'month':
                groupExpr = "DATE_TRUNC('month', t.transaction_date)";
                break;
            default:
                groupExpr = "DATE_TRUNC('day', t.transaction_date)";
        }

        const salesOverTime = await pool.query(`
      SELECT 
        ${groupExpr} as period,
        COUNT(*) as transaction_count,
        SUM(total_amount) as revenue,
        SUM(total_gst) as gst_collected,
        AVG(total_amount) as avg_transaction
      FROM transactions t
      ${dateFilter}
      GROUP BY ${groupExpr}
      ORDER BY period ASC
    `, params);

        // Payment method breakdown
        const paymentBreakdown = await pool.query(`
      SELECT 
        payment_method,
        COUNT(*) as count,
        SUM(total_amount) as total
      FROM transactions t
      ${dateFilter}
      GROUP BY payment_method
      ORDER BY total DESC
    `, params);

        // Top selling items
        const topItems = await pool.query(`
      SELECT 
        ti.item_name,
        SUM(ti.quantity) as total_quantity,
        SUM(ti.line_total) as total_revenue
      FROM transaction_items ti
      JOIN transactions t ON ti.transaction_id = t.transaction_id
      ${dateFilter}
      GROUP BY ti.item_name
      ORDER BY total_quantity DESC
      LIMIT 10
    `, params);

        // Top cashiers
        const topCashiers = await pool.query(`
      SELECT 
        u.full_name,
        COUNT(*) as transaction_count,
        SUM(t.total_amount) as total_sales
      FROM transactions t
      JOIN users u ON t.cashier_id = u.user_id
      ${dateFilter}
      GROUP BY u.full_name
      ORDER BY total_sales DESC
      LIMIT 10
    `, params);

        // Hourly sales distribution (for today or the period)
        const hourlySales = await pool.query(`
      SELECT 
        EXTRACT(HOUR FROM t.transaction_date) as hour,
        COUNT(*) as transaction_count,
        SUM(t.total_amount) as revenue
      FROM transactions t
      ${dateFilter}
      GROUP BY EXTRACT(HOUR FROM t.transaction_date)
      ORDER BY hour
    `, params);

        return successResponse(res, {
            salesOverTime: salesOverTime.rows,
            paymentBreakdown: paymentBreakdown.rows,
            topSellingItems: topItems.rows,
            topCashiers: topCashiers.rows,
            hourlySalesDistribution: hourlySales.rows,
        }, 'Sales analytics fetched');
    } catch (error) {
        next(error);
    }
};

/**
 * Inventory Analytics
 * GET /api/v1/analytics/inventory
 */
const getInventoryAnalytics = async (req, res, next) => {
    try {
        // Category-wise distribution
        const categoryDistribution = await pool.query(`
      SELECT 
        COALESCE(category, 'Uncategorized') as category,
        COUNT(*) as item_count,
        SUM(current_stock) as total_stock,
        SUM(current_stock * cost_price) as stock_value,
        SUM(current_stock * selling_price) as potential_revenue
      FROM inventory_items
      WHERE is_active = true
      GROUP BY category
      ORDER BY stock_value DESC
    `);

        // Stock status overview
        const stockStatus = await pool.query(`
      SELECT
        COUNT(*) as total_items,
        COUNT(*) FILTER (WHERE current_stock = 0) as out_of_stock,
        COUNT(*) FILTER (WHERE current_stock > 0 AND current_stock <= minimum_stock_level) as low_stock,
        COUNT(*) FILTER (WHERE current_stock > minimum_stock_level) as healthy_stock,
        COALESCE(SUM(current_stock * cost_price), 0) as total_stock_value
      FROM inventory_items
      WHERE is_active = true
    `);

        // Slow moving items (not sold in last 30 days)
        const slowMoving = await pool.query(`
      SELECT i.item_id, i.item_name, i.current_stock, i.selling_price,
             MAX(sm.created_at) as last_movement
      FROM inventory_items i
      LEFT JOIN stock_movements sm ON i.item_id = sm.item_id AND sm.movement_type = 'sale'
      WHERE i.is_active = true AND i.current_stock > 0
      GROUP BY i.item_id
      HAVING MAX(sm.created_at) < CURRENT_DATE - INTERVAL '30 days' 
         OR MAX(sm.created_at) IS NULL
      ORDER BY i.current_stock DESC
      LIMIT 20
    `);

        // Fast moving items (highest sales velocity)
        const fastMoving = await pool.query(`
      SELECT 
        i.item_id, i.item_name, i.current_stock,
        COALESCE(SUM(sm.quantity), 0) as total_sold_30d
      FROM inventory_items i
      LEFT JOIN stock_movements sm ON i.item_id = sm.item_id 
        AND sm.movement_type = 'sale' 
        AND sm.created_at >= CURRENT_DATE - INTERVAL '30 days'
      WHERE i.is_active = true
      GROUP BY i.item_id
      ORDER BY total_sold_30d DESC
      LIMIT 20
    `);

        return successResponse(res, {
            categoryDistribution: categoryDistribution.rows,
            stockStatus: stockStatus.rows[0],
            slowMovingItems: slowMoving.rows,
            fastMovingItems: fastMoving.rows,
        }, 'Inventory analytics fetched');
    } catch (error) {
        next(error);
    }
};

/**
 * Vendor Analytics
 * GET /api/v1/analytics/vendors
 */
const getVendorAnalytics = async (req, res, next) => {
    try {
        // Top vendors by purchase volume
        const topVendors = await pool.query(`
      SELECT 
        v.vendor_id, v.vendor_name, v.outstanding_balance,
        COUNT(vp.purchase_id) as total_orders,
        COALESCE(SUM(vp.total_amount), 0) as total_purchase_amount
      FROM vendors v
      LEFT JOIN vendor_purchases vp ON v.vendor_id = vp.vendor_id
      WHERE v.is_active = true
      GROUP BY v.vendor_id
      ORDER BY total_purchase_amount DESC
      LIMIT 10
    `);

        // Payment status breakdown
        const paymentStatus = await pool.query(`
      SELECT 
        payment_status,
        COUNT(*) as count,
        SUM(total_amount) as total_amount,
        SUM(amount_due) as total_due
      FROM vendor_purchases
      GROUP BY payment_status
    `);

        // Outstanding payments
        const outstanding = await pool.query(`
      SELECT 
        SUM(outstanding_balance) as total_outstanding,
        COUNT(*) FILTER (WHERE outstanding_balance > 0) as vendors_with_outstanding
      FROM vendors
      WHERE is_active = true
    `);

        return successResponse(res, {
            topVendors: topVendors.rows,
            paymentStatusBreakdown: paymentStatus.rows,
            outstandingPayments: outstanding.rows[0],
        }, 'Vendor analytics fetched');
    } catch (error) {
        next(error);
    }
};

/**
 * Customer Analytics
 * GET /api/v1/analytics/customers
 */
const getCustomerAnalytics = async (req, res, next) => {
    try {
        // Top customers by purchase value
        const topCustomers = await pool.query(`
      SELECT 
        c.customer_id, c.full_name, c.phone, c.customer_type,
        c.total_purchases, c.loyalty_points,
        COUNT(t.transaction_id) as transaction_count
      FROM customers c
      LEFT JOIN transactions t ON c.customer_id = t.customer_id AND t.payment_status = 'completed'
      WHERE c.is_active = true
      GROUP BY c.customer_id
      ORDER BY c.total_purchases DESC
      LIMIT 20
    `);

        // Customer type distribution
        const typeDistribution = await pool.query(`
      SELECT 
        customer_type,
        COUNT(*) as count,
        SUM(total_purchases) as total_revenue
      FROM customers
      WHERE is_active = true
      GROUP BY customer_type
    `);

        // New customers (last 30 days)
        const newCustomers = await pool.query(`
      SELECT COUNT(*) as new_customers_30d
      FROM customers
      WHERE created_at >= CURRENT_DATE - INTERVAL '30 days' AND is_active = true
    `);

        // Repeat customers
        const repeatCustomers = await pool.query(`
      SELECT COUNT(*) as repeat_customers
      FROM (
        SELECT customer_id, COUNT(*) as txn_count
        FROM transactions
        WHERE customer_id IS NOT NULL AND payment_status = 'completed'
        GROUP BY customer_id
        HAVING COUNT(*) > 1
      ) sub
    `);

        return successResponse(res, {
            topCustomers: topCustomers.rows,
            customerTypeDistribution: typeDistribution.rows,
            newCustomers30d: parseInt(newCustomers.rows[0].new_customers_30d),
            repeatCustomers: parseInt(repeatCustomers.rows[0].repeat_customers),
        }, 'Customer analytics fetched');
    } catch (error) {
        next(error);
    }
};

/**
 * Export report as Excel
 * GET /api/v1/reports/export/excel
 */
const exportExcel = async (req, res, next) => {
    try {
        const { type = 'sales', start_date, end_date } = req.query;

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'POS System';
        workbook.created = new Date();

        if (type === 'sales') {
            const sheet = workbook.addWorksheet('Sales Report');

            sheet.columns = [
                { header: 'Invoice', key: 'invoice_number', width: 20 },
                { header: 'Date', key: 'transaction_date', width: 20 },
                { header: 'Customer', key: 'customer_name', width: 25 },
                { header: 'Subtotal', key: 'subtotal', width: 15 },
                { header: 'Discount', key: 'discount_amount', width: 15 },
                { header: 'CGST', key: 'cgst_amount', width: 12 },
                { header: 'SGST', key: 'sgst_amount', width: 12 },
                { header: 'IGST', key: 'igst_amount', width: 12 },
                { header: 'Total GST', key: 'total_gst', width: 12 },
                { header: 'Total', key: 'total_amount', width: 15 },
                { header: 'Payment', key: 'payment_method', width: 12 },
                { header: 'Status', key: 'payment_status', width: 12 },
            ];

            let query = `SELECT t.*, c.full_name as customer_name 
                    FROM transactions t 
                    LEFT JOIN customers c ON t.customer_id = c.customer_id`;
            const params = [];

            if (start_date && end_date) {
                query += ' WHERE t.transaction_date >= $1 AND t.transaction_date <= $2';
                params.push(start_date, end_date);
            }

            query += ' ORDER BY t.transaction_date DESC';

            const result = await pool.query(query, params);
            result.rows.forEach((row) => sheet.addRow(row));

            // Style header
            sheet.getRow(1).font = { bold: true };
            sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
            sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

        } else if (type === 'inventory') {
            const sheet = workbook.addWorksheet('Inventory Report');

            sheet.columns = [
                { header: 'Item Name', key: 'item_name', width: 30 },
                { header: 'SKU', key: 'sku', width: 15 },
                { header: 'Category', key: 'category', width: 20 },
                { header: 'Cost Price', key: 'cost_price', width: 12 },
                { header: 'Selling Price', key: 'selling_price', width: 12 },
                { header: 'MRP', key: 'mrp', width: 12 },
                { header: 'Stock', key: 'current_stock', width: 10 },
                { header: 'Min Stock', key: 'minimum_stock_level', width: 10 },
                { header: 'GST Rate', key: 'gst_rate', width: 10 },
                { header: 'HSN Code', key: 'hsn_code', width: 12 },
                { header: 'Status', key: 'is_active', width: 10 },
            ];

            const result = await pool.query(
                'SELECT * FROM inventory_items ORDER BY item_name'
            );
            result.rows.forEach((row) => {
                row.is_active = row.is_active ? 'Active' : 'Inactive';
                sheet.addRow(row);
            });

            sheet.getRow(1).font = { bold: true };
            sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
            sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        }

        res.set({
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': `attachment; filename="${type}_report_${new Date().toISOString().split('T')[0]}.xlsx"`,
        });

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        next(error);
    }
};

/**
 * Export report as CSV
 * GET /api/v1/reports/export/csv
 */
const exportCSV = async (req, res, next) => {
    try {
        const { type = 'sales', start_date, end_date } = req.query;

        let data = [];
        let headers = [];

        if (type === 'sales') {
            headers = [
                { id: 'invoice_number', title: 'Invoice' },
                { id: 'transaction_date', title: 'Date' },
                { id: 'customer_name', title: 'Customer' },
                { id: 'subtotal', title: 'Subtotal' },
                { id: 'total_gst', title: 'GST' },
                { id: 'total_amount', title: 'Total' },
                { id: 'payment_method', title: 'Payment Method' },
                { id: 'payment_status', title: 'Status' },
            ];

            let query = `SELECT t.*, c.full_name as customer_name 
                    FROM transactions t 
                    LEFT JOIN customers c ON t.customer_id = c.customer_id`;
            const params = [];

            if (start_date && end_date) {
                query += ' WHERE t.transaction_date >= $1 AND t.transaction_date <= $2';
                params.push(start_date, end_date);
            }

            query += ' ORDER BY t.transaction_date DESC';

            const result = await pool.query(query, params);
            data = result.rows;

        } else if (type === 'inventory') {
            headers = [
                { id: 'item_name', title: 'Item Name' },
                { id: 'sku', title: 'SKU' },
                { id: 'category', title: 'Category' },
                { id: 'cost_price', title: 'Cost Price' },
                { id: 'selling_price', title: 'Selling Price' },
                { id: 'current_stock', title: 'Stock' },
                { id: 'gst_rate', title: 'GST Rate' },
            ];

            const result = await pool.query('SELECT * FROM inventory_items ORDER BY item_name');
            data = result.rows;
        }

        const csvStringifier = createObjectCsvStringifier({ header: headers });
        const csvContent = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(data);

        res.set({
            'Content-Type': 'text/csv',
            'Content-Disposition': `attachment; filename="${type}_report_${new Date().toISOString().split('T')[0]}.csv"`,
        });

        return res.send(csvContent);
    } catch (error) {
        next(error);
    }
};

/**
 * Export report as PDF summary
 * GET /api/v1/reports/export/pdf
 */
const exportPDF = async (req, res, next) => {
    try {
        const { type = 'sales', start_date, end_date } = req.query;
        const PDFDocument = require('pdfkit');
        const doc = new PDFDocument({ size: 'A4', margin: 50 });
        const buffers = [];

        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => {
            const pdfBuffer = Buffer.concat(buffers);
            res.set({
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${type}_report_${new Date().toISOString().split('T')[0]}.pdf"`,
                'Content-Length': pdfBuffer.length,
            });
            res.send(pdfBuffer);
        });

        // Get business settings
        const businessResult = await pool.query('SELECT * FROM business_settings LIMIT 1');
        const business = businessResult.rows[0] || {};

        // Header
        doc.fontSize(18).font('Helvetica-Bold').text(business.shop_name || 'POS System', { align: 'center' });
        doc.fontSize(12).font('Helvetica').text(`${type.toUpperCase()} REPORT`, { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(10).text(`Generated: ${new Date().toLocaleString('en-IN')}`, { align: 'center' });

        if (start_date && end_date) {
            doc.text(`Period: ${start_date} to ${end_date}`, { align: 'center' });
        }

        doc.moveDown();
        doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
        doc.moveDown();

        if (type === 'sales') {
            let query = `SELECT 
                      COUNT(*) as total_transactions,
                      COALESCE(SUM(total_amount), 0) as total_revenue,
                      COALESCE(SUM(total_gst), 0) as total_gst,
                      COALESCE(SUM(discount_amount), 0) as total_discounts,
                      COALESCE(AVG(total_amount), 0) as avg_transaction
                    FROM transactions WHERE payment_status = 'completed'`;
            const params = [];

            if (start_date && end_date) {
                query += ' AND transaction_date >= $1 AND transaction_date <= $2';
                params.push(start_date, end_date);
            }

            const summary = await pool.query(query, params);
            const s = summary.rows[0];

            doc.fontSize(14).font('Helvetica-Bold').text('Sales Summary');
            doc.moveDown(0.5);
            doc.fontSize(11).font('Helvetica');
            doc.text(`Total Transactions: ${s.total_transactions}`);
            doc.text(`Total Revenue: ₹${parseFloat(s.total_revenue).toFixed(2)}`);
            doc.text(`Total GST Collected: ₹${parseFloat(s.total_gst).toFixed(2)}`);
            doc.text(`Total Discounts Given: ₹${parseFloat(s.total_discounts).toFixed(2)}`);
            doc.text(`Average Transaction Value: ₹${parseFloat(s.avg_transaction).toFixed(2)}`);
        } else if (type === 'inventory') {
            const summary = await pool.query(`
        SELECT 
          COUNT(*) as total_items,
          COALESCE(SUM(current_stock), 0) as total_units,
          COALESCE(SUM(current_stock * cost_price), 0) as total_value,
          COUNT(*) FILTER (WHERE current_stock <= minimum_stock_level) as low_stock_count,
          COUNT(*) FILTER (WHERE current_stock = 0) as out_of_stock_count
        FROM inventory_items WHERE is_active = true
      `);
            const s = summary.rows[0];

            doc.fontSize(14).font('Helvetica-Bold').text('Inventory Summary');
            doc.moveDown(0.5);
            doc.fontSize(11).font('Helvetica');
            doc.text(`Total Active Items: ${s.total_items}`);
            doc.text(`Total Units in Stock: ${s.total_units}`);
            doc.text(`Total Inventory Value: ₹${parseFloat(s.total_value).toFixed(2)}`);
            doc.text(`Low Stock Items: ${s.low_stock_count}`);
            doc.text(`Out of Stock Items: ${s.out_of_stock_count}`);
        }

        doc.moveDown(3);
        doc.fontSize(9).text('This is a computer-generated report.', { align: 'center' });

        doc.end();
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getSalesAnalytics,
    getInventoryAnalytics,
    getVendorAnalytics,
    getCustomerAnalytics,
    exportExcel,
    exportCSV,
    exportPDF,
};
