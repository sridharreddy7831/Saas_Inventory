/**
 * Vendor Routes
 */
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate');
const { authenticate, authorize } = require('../middlewares/auth');
const vendorController = require('../controllers/vendorController');

// All vendor routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/vendors:
 *   get:
 *     tags: [Vendors]
 *     summary: Get all vendors (paginated)
 */
router.get('/', vendorController.getVendors);

/**
 * @swagger
 * /api/v1/vendors/{id}:
 *   get:
 *     tags: [Vendors]
 *     summary: Get single vendor
 */
router.get('/:id', vendorController.getVendor);

/**
 * @swagger
 * /api/v1/vendors:
 *   post:
 *     tags: [Vendors]
 *     summary: Create new vendor
 */
router.post(
    '/',
    authorize('admin', 'manager'),
    [
        body('vendor_name').notEmpty().withMessage('Vendor name is required'),
        body('phone').notEmpty().withMessage('Phone number is required'),
        body('gst_number').optional({ values: 'falsy' }).isLength({ min: 15, max: 15 }).withMessage('GST number must be 15 characters'),
    ],
    validate,
    vendorController.createVendor
);

/**
 * @swagger
 * /api/v1/vendors/{id}:
 *   put:
 *     tags: [Vendors]
 *     summary: Update vendor
 */
router.put('/:id', authorize('admin', 'manager'), vendorController.updateVendor);

/**
 * @swagger
 * /api/v1/vendors/{id}:
 *   delete:
 *     tags: [Vendors]
 *     summary: Delete vendor (soft delete)
 */
router.delete('/:id', authorize('admin', 'manager'), vendorController.deleteVendor);

/**
 * @swagger
 * /api/v1/vendors/{id}/history:
 *   get:
 *     tags: [Vendors]
 *     summary: Get vendor purchase and payment history
 */
router.get('/:id/history', vendorController.getVendorHistory);

/**
 * @swagger
 * /api/v1/vendors/{id}/purchases:
 *   get:
 *     tags: [Vendors]
 *     summary: Get vendor purchases
 */
router.get('/:id/purchases', vendorController.getVendorPurchases);

/**
 * @swagger
 * /api/v1/vendors/{id}/payments:
 *   get:
 *     tags: [Vendors]
 *     summary: Get vendor payments
 */
router.get('/:id/payments', vendorController.getVendorPayments);

/**
 * @swagger
 * /api/v1/vendors/{id}/purchases:
 *   post:
 *     tags: [Vendors]
 *     summary: Create a purchase order from vendor
 */
router.post(
    '/:id/purchases',
    authorize('admin', 'manager'),
    [
        body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
        body('items.*.item_id').notEmpty().withMessage('Item ID is required'),
        body('items.*.item_name').notEmpty().withMessage('Item name is required'),
        body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be positive'),
        body('items.*.unit_price').isFloat({ min: 0 }).withMessage('Valid unit price required'),
    ],
    validate,
    vendorController.createVendorPurchase
);

/**
 * @swagger
 * /api/v1/vendors/{id}/payments:
 *   post:
 *     tags: [Vendors]
 *     summary: Record a payment to vendor
 */
router.post(
    '/:id/payments',
    authorize('admin', 'manager'),
    [
        body('amount').isFloat({ min: 0.01 }).withMessage('Valid amount required'),
        body('payment_method')
            .isIn(['cash', 'card', 'upi', 'bank_transfer', 'cheque'])
            .withMessage('Invalid payment method'),
    ],
    validate,
    vendorController.createVendorPayment
);

module.exports = router;
