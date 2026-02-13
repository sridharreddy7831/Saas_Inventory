/**
 * POS (Point of Sale) Routes
 */
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const posController = require('../controllers/posController');

// All POS routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/pos/transactions:
 *   post:
 *     tags: [POS]
 *     summary: Create a new sales transaction
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items, payment_method]
 *             properties:
 *               customer_id: { type: string, format: uuid }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     item_id: { type: string, format: uuid }
 *                     quantity: { type: integer, min: 1 }
 *                     discount_percentage: { type: number }
 *               payment_method: { type: string, enum: [cash, card, upi, razorpay, mixed] }
 *               cart_discount_percentage: { type: number }
 *               notes: { type: string }
 *     responses:
 *       201: { description: Transaction created successfully }
 *       400: { description: Validation error or insufficient stock }
 */
router.post(
    '/transactions',
    /* [
        body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
        body('items.*.item_id').notEmpty().withMessage('Item ID is required'),
        body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer'),
        body('payment_method')
            .isIn(['cash', 'card', 'upi', 'razorpay', 'bank_transfer', 'mixed'])
            .withMessage('Invalid payment method'),
    ],
    validate, */
    posController.createTransaction
);

/**
 * @swagger
 * /api/v1/pos/transactions:
 *   get:
 *     tags: [POS]
 *     summary: Get all transactions (paginated)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *       - in: query
 *         name: start_date
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: end_date
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: payment_method
 *         schema: { type: string }
 *       - in: query
 *         name: payment_status
 *         schema: { type: string }
 */
router.get('/transactions', posController.getTransactions);

/**
 * @swagger
 * /api/v1/pos/transactions/{id}:
 *   get:
 *     tags: [POS]
 *     summary: Get transaction details
 */
router.get('/transactions/:id', posController.getTransaction);

/**
 * @swagger
 * /api/v1/pos/transactions/{id}/refund:
 *   post:
 *     tags: [POS]
 *     summary: Refund a transaction (restores stock)
 */
router.post('/transactions/:id/refund', posController.refundTransaction);

/**
 * @swagger
 * /api/v1/pos/transactions/{id}/invoice:
 *   get:
 *     tags: [POS]
 *     summary: Get invoice PDF for a transaction
 */
router.get('/transactions/:id/invoice', posController.getInvoicePDF);

/**
 * @swagger
 * /api/v1/pos/cart/calculate:
 *   post:
 *     tags: [POS]
 *     summary: Calculate cart totals with GST (preview before sale)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     item_id: { type: string }
 *                     quantity: { type: integer }
 *               customer_id: { type: string }
 *               cart_discount_percentage: { type: number }
 */
router.post('/cart/calculate', posController.calculateCart);

/**
 * @swagger
 * /api/v1/pos/payment/razorpay/create-order:
 *   post:
 *     tags: [POS - Payments]
 *     summary: Create a Razorpay order for online payment
 */
router.post(
    '/payment/razorpay/create-order',
    [body('amount').isFloat({ min: 1 }).withMessage('Valid amount required')],
    validate,
    posController.createRazorpayOrder
);

/**
 * @swagger
 * /api/v1/pos/payment/razorpay/verify:
 *   post:
 *     tags: [POS - Payments]
 *     summary: Verify Razorpay payment signature
 */
router.post(
    '/payment/razorpay/verify',
    [
        body('razorpay_order_id').notEmpty().withMessage('Order ID required'),
        body('razorpay_payment_id').notEmpty().withMessage('Payment ID required'),
        body('razorpay_signature').notEmpty().withMessage('Signature required'),
    ],
    validate,
    posController.verifyRazorpayPayment
);

module.exports = router;
