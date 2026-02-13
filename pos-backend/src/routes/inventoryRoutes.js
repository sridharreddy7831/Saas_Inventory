/**
 * Inventory Routes
 */
const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const { validate } = require('../middlewares/validate');
const { authenticate, authorize } = require('../middlewares/auth');
const upload = require('../middlewares/upload');
const inventoryController = require('../controllers/inventoryController');

// All inventory routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/inventory/items:
 *   get:
 *     tags: [Inventory]
 *     summary: Get all inventory items (paginated)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [item_name, selling_price, current_stock, created_at, category] }
 *       - in: query
 *         name: sort_order
 *         schema: { type: string, enum: [ASC, DESC] }
 *     responses:
 *       200: { description: List of inventory items }
 */
router.get('/items', inventoryController.getItems);

/**
 * @swagger
 * /api/v1/inventory/items/low-stock:
 *   get:
 *     tags: [Inventory]
 *     summary: Get items below minimum stock level
 */
router.get('/items/low-stock', inventoryController.getLowStockItems);

/**
 * @swagger
 * /api/v1/inventory/items/search:
 *   get:
 *     tags: [Inventory]
 *     summary: Search inventory items
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema: { type: string }
 */
router.get('/items/search', inventoryController.searchItems);

/**
 * @swagger
 * /api/v1/inventory/items/{id}:
 *   get:
 *     tags: [Inventory]
 *     summary: Get single inventory item
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 */
router.get('/items/:id', inventoryController.getItem);

/**
 * @swagger
 * /api/v1/inventory/items:
 *   post:
 *     tags: [Inventory]
 *     summary: Create new inventory item
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [item_name, cost_price, selling_price, mrp]
 *             properties:
 *               item_name: { type: string }
 *               cost_price: { type: number }
 *               selling_price: { type: number }
 *               mrp: { type: number }
 *               gst_rate: { type: number, default: 18 }
 *               current_stock: { type: integer, default: 0 }
 */
router.post(
    '/items',
    authorize('admin', 'manager'),
    [
        body('item_name').notEmpty().withMessage('Item name is required'),
        body('cost_price').isFloat({ min: 0 }).withMessage('Valid cost price required'),
        body('selling_price').isFloat({ min: 0 }).withMessage('Valid selling price required'),
        body('mrp').isFloat({ min: 0 }).withMessage('Valid MRP required'),
        body('gst_rate').optional().isFloat({ min: 0, max: 100 }).withMessage('GST rate must be 0-100'),
    ],
    validate,
    inventoryController.createItem
);

/**
 * @swagger
 * /api/v1/inventory/items/{id}:
 *   put:
 *     tags: [Inventory]
 *     summary: Update inventory item
 */
router.put(
    '/items/:id',
    authorize('admin', 'manager'),
    inventoryController.updateItem
);

/**
 * @swagger
 * /api/v1/inventory/items/{id}:
 *   delete:
 *     tags: [Inventory]
 *     summary: Delete inventory item (soft delete)
 */
router.delete(
    '/items/:id',
    authorize('admin', 'manager'),
    inventoryController.deleteItem
);

/**
 * @swagger
 * /api/v1/inventory/items/{id}/stock:
 *   patch:
 *     tags: [Inventory]
 *     summary: Update stock for an item
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantity, movement_type]
 *             properties:
 *               quantity: { type: integer }
 *               movement_type: { type: string, enum: [purchase, sale, adjustment, return, damage, transfer] }
 *               notes: { type: string }
 */
router.patch(
    '/items/:id/stock',
    authorize('admin', 'manager'),
    [
        body('quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer'),
        body('movement_type')
            .isIn(['purchase', 'sale', 'adjustment', 'return', 'damage', 'transfer'])
            .withMessage('Invalid movement type'),
    ],
    validate,
    inventoryController.updateStock
);

/**
 * @swagger
 * /api/v1/inventory/items/{id}/image:
 *   post:
 *     tags: [Inventory]
 *     summary: Upload item image
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               image: { type: string, format: binary }
 */
router.post(
    '/items/:id/image',
    authorize('admin', 'manager'),
    upload.single('image'),
    inventoryController.uploadItemImage
);

module.exports = router;
