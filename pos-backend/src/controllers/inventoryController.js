/**
 * Inventory Controller
 * Handles CRUD operations for inventory items, stock management, and search
 */
const pool = require('../config/db');
const { successResponse, createdResponse, paginatedResponse, errorResponse } = require('../utils/response');
const { cacheGet, cacheSet, cacheDelPattern } = require('../config/redis');
const { uploadImage } = require('../services/imageService');

/**
 * Get all inventory items with pagination and filtering
 * GET /api/v1/inventory/items
 */
const getItems = async (req, res, next) => {
    try {
        const {
            page = 1,
            limit = 20,
            category,
            vendor_id,
            sort_by = 'created_at',
            sort_order = 'DESC',
            is_active,
        } = req.query;

        const offset = (page - 1) * limit;
        const params = [];
        const conditions = [];
        let paramIndex = 1;

        if (category) {
            conditions.push(`i.category = $${paramIndex++}`);
            params.push(category);
        }

        if (vendor_id) {
            conditions.push(`i.vendor_id = $${paramIndex++}`);
            params.push(vendor_id);
        }

        // Default to showing only active items unless explicitly set to 'false'
        const showActive = is_active !== 'false';
        conditions.push(`i.is_active = $${paramIndex++}`);
        params.push(showActive);

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        // Whitelist sortable columns
        const allowedSorts = ['item_name', 'selling_price', 'current_stock', 'created_at', 'category'];
        const sortCol = allowedSorts.includes(sort_by) ? sort_by : 'created_at';
        const sortDir = sort_order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        // Count total
        const countResult = await pool.query(
            `SELECT COUNT(*) FROM inventory_items i ${whereClause}`,
            params
        );
        const total = parseInt(countResult.rows[0].count);

        // Fetch items
        params.push(limit, offset);
        const result = await pool.query(
            `SELECT i.*, v.vendor_name 
       FROM inventory_items i 
       LEFT JOIN vendors v ON i.vendor_id = v.vendor_id 
       ${whereClause} 
       ORDER BY i.${sortCol} ${sortDir} 
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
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
 * Get single inventory item
 * GET /api/v1/inventory/items/:id
 */
const getItem = async (req, res, next) => {
    try {
        const { id } = req.params;

        // Try cache first
        const cached = await cacheGet(`item:${id}`);
        if (cached) return successResponse(res, cached);

        const result = await pool.query(
            `SELECT i.*, v.vendor_name 
       FROM inventory_items i 
       LEFT JOIN vendors v ON i.vendor_id = v.vendor_id 
       WHERE i.item_id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Item not found', 404);
        }

        await cacheSet(`item:${id}`, result.rows[0], 300);

        return successResponse(res, result.rows[0]);
    } catch (error) {
        next(error);
    }
};

/**
 * Create new inventory item
 * POST /api/v1/inventory/items
 */
const createItem = async (req, res, next) => {
    try {
        const {
            item_name, item_description, sku, barcode, category, vendor_id,
            cost_price, selling_price, mrp, discount_percentage,
            current_stock, minimum_stock_level, alert_threshold_percentage,
            hsn_code, gst_rate, unit_of_measure,
        } = req.body;

        const result = await pool.query(
            `INSERT INTO inventory_items (
        item_name, item_description, sku, barcode, category, vendor_id,
        cost_price, selling_price, mrp, discount_percentage,
        current_stock, minimum_stock_level, alert_threshold_percentage,
        hsn_code, gst_rate, unit_of_measure
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      RETURNING *`,
            [
                item_name, item_description, sku, barcode, category, vendor_id || null,
                cost_price, selling_price, mrp, discount_percentage || 0,
                current_stock || 0, minimum_stock_level || 10, alert_threshold_percentage || 20,
                hsn_code, gst_rate || 18, unit_of_measure || 'piece',
            ]
        );

        // Record initial stock movement if stock > 0
        if (current_stock > 0) {
            await pool.query(
                `INSERT INTO stock_movements (item_id, movement_type, quantity, previous_stock, new_stock, user_id, notes)
         VALUES ($1, 'adjustment', $2, 0, $2, $3, 'Initial stock entry')`,
                [result.rows[0].item_id, current_stock, req.user.userId]
            );
        }

        await cacheDelPattern('item:*');

        return createdResponse(res, result.rows[0], 'Item created successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Update inventory item
 * PUT /api/v1/inventory/items/:id
 */
const updateItem = async (req, res, next) => {
    try {
        const { id } = req.params;
        const {
            item_name, item_description, sku, barcode, category, vendor_id,
            cost_price, selling_price, mrp, discount_percentage,
            minimum_stock_level, alert_threshold_percentage,
            hsn_code, gst_rate, unit_of_measure, is_active,
        } = req.body;

        const result = await pool.query(
            `UPDATE inventory_items SET
        item_name = COALESCE($1, item_name),
        item_description = COALESCE($2, item_description),
        sku = COALESCE($3, sku),
        barcode = COALESCE($4, barcode),
        category = COALESCE($5, category),
        vendor_id = COALESCE($6, vendor_id),
        cost_price = COALESCE($7, cost_price),
        selling_price = COALESCE($8, selling_price),
        mrp = COALESCE($9, mrp),
        discount_percentage = COALESCE($10, discount_percentage),
        minimum_stock_level = COALESCE($11, minimum_stock_level),
        alert_threshold_percentage = COALESCE($12, alert_threshold_percentage),
        hsn_code = COALESCE($13, hsn_code),
        gst_rate = COALESCE($14, gst_rate),
        unit_of_measure = COALESCE($15, unit_of_measure),
        is_active = COALESCE($16, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE item_id = $17
      RETURNING *`,
            [
                item_name, item_description, sku, barcode, category, vendor_id,
                cost_price, selling_price, mrp, discount_percentage,
                minimum_stock_level, alert_threshold_percentage,
                hsn_code, gst_rate, unit_of_measure, is_active, id,
            ]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Item not found', 404);
        }

        await cacheDelPattern('item:*');

        return successResponse(res, result.rows[0], 'Item updated successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Delete inventory item (soft delete)
 * DELETE /api/v1/inventory/items/:id
 */
const deleteItem = async (req, res, next) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `UPDATE inventory_items SET is_active = false, updated_at = CURRENT_TIMESTAMP 
       WHERE item_id = $1 RETURNING item_id`,
            [id]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Item not found', 404);
        }

        await cacheDelPattern('item:*');

        return successResponse(res, null, 'Item deleted successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Update stock for an item
 * PATCH /api/v1/inventory/items/:id/stock
 */
const updateStock = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { quantity, movement_type, notes } = req.body;

        // Get current stock
        const itemResult = await pool.query(
            'SELECT item_id, current_stock, item_name FROM inventory_items WHERE item_id = $1',
            [id]
        );

        if (itemResult.rows.length === 0) {
            return errorResponse(res, 'Item not found', 404);
        }

        const item = itemResult.rows[0];
        let newStock;

        if (movement_type === 'sale' || movement_type === 'damage') {
            newStock = item.current_stock - Math.abs(quantity);
        } else {
            newStock = item.current_stock + Math.abs(quantity);
        }

        if (newStock < 0) {
            return errorResponse(res, 'Insufficient stock', 400);
        }

        // Update stock
        await pool.query(
            'UPDATE inventory_items SET current_stock = $1, updated_at = CURRENT_TIMESTAMP WHERE item_id = $2',
            [newStock, id]
        );

        // Record stock movement
        await pool.query(
            `INSERT INTO stock_movements (item_id, movement_type, quantity, previous_stock, new_stock, user_id, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [id, movement_type, Math.abs(quantity), item.current_stock, newStock, req.user.userId, notes]
        );

        // Check for low stock and create notification
        const updatedItem = await pool.query(
            'SELECT * FROM inventory_items WHERE item_id = $1',
            [id]
        );
        const updated = updatedItem.rows[0];

        if (updated.current_stock <= updated.minimum_stock_level) {
            await pool.query(
                `INSERT INTO notifications (title, message, type, reference_id, reference_type)
         VALUES ($1, $2, 'low_stock', $3, 'inventory_item')`,
                [
                    `Low Stock: ${item.item_name}`,
                    `${item.item_name} stock is at ${newStock} units (minimum: ${updated.minimum_stock_level})`,
                    id,
                ]
            );
        }

        await cacheDelPattern('item:*');

        return successResponse(res, {
            item_id: id,
            item_name: item.item_name,
            previous_stock: item.current_stock,
            new_stock: newStock,
            movement_type,
        }, 'Stock updated successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Get low stock items
 * GET /api/v1/inventory/items/low-stock
 */
const getLowStockItems = async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT i.*, v.vendor_name 
       FROM inventory_items i 
       LEFT JOIN vendors v ON i.vendor_id = v.vendor_id 
       WHERE i.current_stock <= i.minimum_stock_level AND i.is_active = true
       ORDER BY i.current_stock ASC`
        );

        return successResponse(res, result.rows, `${result.rows.length} low stock items found`);
    } catch (error) {
        next(error);
    }
};

/**
 * Search inventory items
 * GET /api/v1/inventory/items/search
 */
const searchItems = async (req, res, next) => {
    try {
        const { q, category } = req.query;

        if (!q || q.length < 2) {
            return errorResponse(res, 'Search query must be at least 2 characters', 400);
        }

        let query = `SELECT i.*, v.vendor_name 
       FROM inventory_items i 
       LEFT JOIN vendors v ON i.vendor_id = v.vendor_id 
       WHERE i.is_active = true AND (
         i.item_name ILIKE $1 OR i.sku ILIKE $1 OR i.barcode ILIKE $1 OR i.category ILIKE $1
       )`;
        const params = [`%${q}%`];

        if (category) {
            query += ` AND i.category = $2`;
            params.push(category);
        }

        query += ' ORDER BY i.item_name LIMIT 50';

        const result = await pool.query(query, params);

        return successResponse(res, result.rows, `${result.rows.length} items found`);
    } catch (error) {
        next(error);
    }
};

/**
 * Upload item image
 * POST /api/v1/inventory/items/:id/image
 */
const uploadItemImage = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!req.file) {
            return errorResponse(res, 'No image file provided', 400);
        }

        const imageUrl = await uploadImage(req.file, 'products');

        await pool.query(
            'UPDATE inventory_items SET item_image_url = $1, updated_at = CURRENT_TIMESTAMP WHERE item_id = $2',
            [imageUrl, id]
        );

        await cacheDelPattern('item:*');

        return successResponse(res, { imageUrl }, 'Image uploaded successfully');
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getItems,
    getItem,
    createItem,
    updateItem,
    deleteItem,
    updateStock,
    getLowStockItems,
    searchItems,
    uploadItemImage,
};
