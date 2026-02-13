/**
 * Analytics & Reports Routes
 */
const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middlewares/auth');
const analyticsController = require('../controllers/analyticsController');

// All analytics routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/analytics/sales:
 *   get:
 *     tags: [Analytics]
 *     summary: Get sales analytics
 *     parameters:
 *       - in: query
 *         name: start_date
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: end_date
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: group_by
 *         schema: { type: string, enum: [hour, day, week, month] }
 */
router.get('/sales', analyticsController.getSalesAnalytics);

/**
 * @swagger
 * /api/v1/analytics/inventory:
 *   get:
 *     tags: [Analytics]
 *     summary: Get inventory analytics (category distribution, stock status, fast/slow movers)
 */
router.get('/inventory', analyticsController.getInventoryAnalytics);

/**
 * @swagger
 * /api/v1/analytics/vendors:
 *   get:
 *     tags: [Analytics]
 *     summary: Get vendor analytics (top vendors, payment status, outstanding)
 */
router.get('/vendors', authorize('admin', 'manager'), analyticsController.getVendorAnalytics);

/**
 * @swagger
 * /api/v1/analytics/customers:
 *   get:
 *     tags: [Analytics]
 *     summary: Get customer analytics (top customers, type distribution, retention)
 */
router.get('/customers', analyticsController.getCustomerAnalytics);

/**
 * @swagger
 * /api/v1/reports/export/excel:
 *   get:
 *     tags: [Reports]
 *     summary: Export report as Excel file
 *     parameters:
 *       - in: query
 *         name: type
 *         schema: { type: string, enum: [sales, inventory] }
 *       - in: query
 *         name: start_date
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: end_date
 *         schema: { type: string, format: date }
 */
router.get('/export/excel', authorize('admin', 'manager'), analyticsController.exportExcel);

/**
 * @swagger
 * /api/v1/reports/export/csv:
 *   get:
 *     tags: [Reports]
 *     summary: Export report as CSV file
 */
router.get('/export/csv', authorize('admin', 'manager'), analyticsController.exportCSV);

/**
 * @swagger
 * /api/v1/reports/export/pdf:
 *   get:
 *     tags: [Reports]
 *     summary: Export report as PDF summary
 */
router.get('/export/pdf', authorize('admin', 'manager'), analyticsController.exportPDF);

module.exports = router;
