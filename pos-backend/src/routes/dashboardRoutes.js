/**
 * Dashboard Routes
 */
const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const dashboardController = require('../controllers/dashboardController');

// All dashboard routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/dashboard/overview:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get dashboard overview with KPIs
 *     description: Returns today's sales, monthly sales, inventory stats, customer stats, vendor stats, recent transactions, and unread notification count
 *     responses:
 *       200: { description: Dashboard overview data }
 */
router.get('/overview', dashboardController.getOverview);

/**
 * @swagger
 * /api/v1/dashboard/notifications:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get notifications
 *     parameters:
 *       - in: query
 *         name: unread_only
 *         schema: { type: boolean }
 */
router.get('/notifications', dashboardController.getNotifications);

/**
 * @swagger
 * /api/v1/dashboard/notifications/{id}/read:
 *   patch:
 *     tags: [Dashboard]
 *     summary: Mark notification as read
 */
router.patch('/notifications/:id/read', dashboardController.markNotificationRead);

/**
 * @swagger
 * /api/v1/dashboard/reminders:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get payment reminders (upcoming vendor payments)
 */
router.get('/reminders', dashboardController.getReminders);

/**
 * @swagger
 * /api/v1/dashboard/gst-summary:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get GST summary for a period
 *     parameters:
 *       - in: query
 *         name: start_date
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: end_date
 *         schema: { type: string, format: date }
 */
router.get('/gst-summary', dashboardController.getGstSummary);

module.exports = router;
