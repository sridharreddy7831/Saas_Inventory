/**
 * Dashboard Controller
 * Provides business overview, notifications, reminders, and GST summary
 */
const pool = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { cacheGet, cacheSet } = require('../config/redis');

/**
 * Get dashboard overview
 * GET /api/v1/dashboard/overview
 */
const getOverview = async (req, res, next) => {
  try {
    const cached = await cacheGet('dashboard:overview');
    if (cached) return successResponse(res, cached);

    // Today's sales
    const todaySales = await pool.query(`
      SELECT 
        COUNT(*) as total_transactions,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(total_gst), 0) as total_gst,
        COALESCE(AVG(total_amount), 0) as avg_transaction_value
      FROM transactions 
      WHERE DATE(transaction_date) = CURRENT_DATE 
        AND payment_status = 'completed'
    `);

    // This month's sales
    const monthlySales = await pool.query(`
      SELECT 
        COUNT(*) as total_transactions,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(total_gst), 0) as total_gst
      FROM transactions 
      WHERE DATE_TRUNC('month', transaction_date) = DATE_TRUNC('month', CURRENT_DATE)
        AND payment_status = 'completed'
    `);

    // Inventory stats
    const inventoryStats = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE is_active = true) as total_items,
        COUNT(*) FILTER (WHERE current_stock <= minimum_stock_level AND is_active = true) as low_stock_items,
        COUNT(*) FILTER (WHERE current_stock = 0 AND is_active = true) as out_of_stock_items,
        COALESCE(SUM(current_stock * cost_price) FILTER (WHERE is_active = true), 0) as inventory_value
      FROM inventory_items
    `);

    // Customer stats
    const customerStats = await pool.query(`
      SELECT COUNT(*) as total_customers,
        COUNT(*) FILTER (WHERE last_purchase_date >= CURRENT_DATE - INTERVAL '30 days') as active_customers
      FROM customers WHERE is_active = true
    `);

    // Vendor stats
    const vendorStats = await pool.query(`
      SELECT 
        COUNT(*) as total_vendors,
        COALESCE(SUM(outstanding_balance), 0) as total_payables
      FROM vendors WHERE is_active = true
    `);

    // Recent transactions
    const recentTransactions = await pool.query(`
      SELECT t.transaction_id, t.invoice_number, t.total_amount, t.payment_method, 
             t.payment_status, t.transaction_date, c.full_name as customer_name
      FROM transactions t
      LEFT JOIN customers c ON t.customer_id = c.customer_id
      ORDER BY t.transaction_date DESC LIMIT 5
    `);

    // Unread notifications count
    const notifCount = await pool.query(
      'SELECT COUNT(*) FROM notifications WHERE is_read = false'
    );

    const data = {
      today: todaySales.rows[0],
      thisMonth: monthlySales.rows[0],
      inventory: inventoryStats.rows[0],
      customers: customerStats.rows[0],
      vendors: vendorStats.rows[0],
      recentTransactions: recentTransactions.rows,
      unreadNotifications: parseInt(notifCount.rows[0].count),
    };

    await cacheSet('dashboard:overview', data, 60); // Cache for 1 minute

    return successResponse(res, data, 'Dashboard overview fetched');
  } catch (error) {
    next(error);
  }
};

/**
 * Get notifications
 * GET /api/v1/dashboard/notifications
 */
const getNotifications = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, unread_only } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM notifications';
    const params = [];

    if (unread_only === 'true') {
      query += ' WHERE is_read = false';
    }

    query += ' ORDER BY created_at DESC LIMIT $1 OFFSET $2';
    params.push(limit, offset);

    const result = await pool.query(query, params);

    return successResponse(res, result.rows);
  } catch (error) {
    next(error);
  }
};

/**
 * Mark notification as read
 * PATCH /api/v1/dashboard/notifications/:id/read
 */
const markNotificationRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'UPDATE notifications SET is_read = true WHERE notification_id = $1 RETURNING *',
      [id]
    );

    if (result.rows.length === 0) {
      return errorResponse(res, 'Notification not found', 404);
    }

    return successResponse(res, result.rows[0], 'Notification marked as read');
  } catch (error) {
    next(error);
  }
};

/**
 * Get payment reminders (upcoming vendor payments)
 * GET /api/v1/dashboard/reminders
 */
const getReminders = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT vp.purchase_id, vp.purchase_order_number, vp.amount_due, vp.due_date,
             v.vendor_name, v.phone as vendor_phone
      FROM vendor_purchases vp
      JOIN vendors v ON vp.vendor_id = v.vendor_id
      WHERE vp.payment_status != 'paid' AND vp.amount_due > 0
      ORDER BY vp.due_date ASC NULLS LAST
      LIMIT 20
    `);

    return successResponse(res, result.rows, 'Payment reminders fetched');
  } catch (error) {
    next(error);
  }
};

/**
 * Get GST summary for a period
 * GET /api/v1/dashboard/gst-summary
 */
const getGstSummary = async (req, res, next) => {
  try {
    const { start_date, end_date, period = 'month' } = req.query;

    let dateFilter = '';
    const params = [];

    if (start_date && end_date) {
      dateFilter = 'WHERE t.transaction_date >= $1 AND t.transaction_date <= $2';
      params.push(start_date, end_date);
    } else {
      dateFilter = "WHERE DATE_TRUNC('month', t.transaction_date) = DATE_TRUNC('month', CURRENT_DATE)";
    }

    // Sales GST (collected)
    const salesGst = await pool.query(`
      SELECT 
        COALESCE(SUM(cgst_amount), 0) as total_cgst,
        COALESCE(SUM(sgst_amount), 0) as total_sgst,
        COALESCE(SUM(igst_amount), 0) as total_igst,
        COALESCE(SUM(total_gst), 0) as total_gst_collected,
        COALESCE(SUM(taxable_amount), 0) as total_taxable_amount
      FROM transactions t
      ${dateFilter} AND payment_status = 'completed'
    `, params);

    // Purchase GST (paid to vendors / input credit)
    const purchaseGst = await pool.query(`
      SELECT 
        COALESCE(SUM(gst_amount), 0) as total_gst_paid,
        COALESCE(SUM(subtotal), 0) as total_purchase_amount
      FROM vendor_purchases
      ${dateFilter.replace(/t\./g, '')}
    `, params);

    const collected = parseFloat(salesGst.rows[0].total_gst_collected);
    const paid = parseFloat(purchaseGst.rows[0].total_gst_paid);

    return successResponse(res, {
      gst_collected: salesGst.rows[0],
      gst_paid: purchaseGst.rows[0],
      net_gst_liability: (collected - paid).toFixed(2),
    }, 'GST summary fetched');
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOverview,
  getNotifications,
  markNotificationRead,
  getReminders,
  getGstSummary,
};
