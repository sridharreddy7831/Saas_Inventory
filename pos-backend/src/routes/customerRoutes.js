/**
 * Customer Routes
 */
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const customerController = require('../controllers/customerController');

// All customer routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/customers:
 *   get:
 *     tags: [Customers]
 *     summary: Get all customers (paginated)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: customer_type
 *         schema: { type: string, enum: [online, offline, both] }
 */
router.get('/', customerController.getCustomers);

/**
 * @swagger
 * /api/v1/customers/search:
 *   get:
 *     tags: [Customers]
 *     summary: Search customers by name, email, or phone
 */
router.get('/search', customerController.searchCustomers);

/**
 * @swagger
 * /api/v1/customers/{id}:
 *   get:
 *     tags: [Customers]
 *     summary: Get single customer
 */
router.get('/:id', customerController.getCustomer);

/**
 * @swagger
 * /api/v1/customers:
 *   post:
 *     tags: [Customers]
 *     summary: Create new customer
 */
router.post(
    '/',
    [
        body('full_name').notEmpty().withMessage('Full name is required'),
        body('phone').notEmpty().withMessage('Phone number is required'),
        body('customer_type').optional({ values: 'falsy' }).isIn(['online', 'offline', 'both']).withMessage('Invalid customer type'),
        body('email').optional({ values: 'falsy' }).isEmail().withMessage('Valid email required'),
    ],
    validate,
    customerController.createCustomer
);

/**
 * @swagger
 * /api/v1/customers/{id}:
 *   put:
 *     tags: [Customers]
 *     summary: Update customer
 */
router.put('/:id', customerController.updateCustomer);

/**
 * @swagger
 * /api/v1/customers/{id}:
 *   delete:
 *     tags: [Customers]
 *     summary: Delete customer (soft delete)
 */
router.delete('/:id', customerController.deleteCustomer);

/**
 * @swagger
 * /api/v1/customers/{id}/history:
 *   get:
 *     tags: [Customers]
 *     summary: Get customer purchase history
 */
router.get('/:id/history', customerController.getCustomerHistory);

module.exports = router;
