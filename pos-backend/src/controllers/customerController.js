/**
 * Customer Controller
 * Handles customer CRUD, search, and purchase history
 */
const pool = require('../config/db');
const bcrypt = require('bcrypt');
const { successResponse, createdResponse, paginatedResponse, errorResponse } = require('../utils/response');
const { cacheGet, cacheSet, cacheDelPattern } = require('../config/redis');

/**
 * Get all customers with pagination
 * GET /api/v1/customers
 */
const getCustomers = async (req, res, next) => {
    try {
        const { page = 1, limit = 20, customer_type, is_active, sort_by = 'created_at', sort_order = 'DESC' } = req.query;
        const offset = (page - 1) * limit;
        const params = [];
        const conditions = [];
        let paramIndex = 1;

        if (customer_type) {
            conditions.push(`customer_type = $${paramIndex++}`);
            params.push(customer_type);
        }

        if (is_active !== undefined) {
            conditions.push(`is_active = $${paramIndex++}`);
            params.push(is_active === 'true');
        } else {
            conditions.push(`is_active = $${paramIndex++}`);
            params.push(true);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const allowedSorts = ['full_name', 'total_purchases', 'loyalty_points', 'created_at', 'last_purchase_date'];
        const sortCol = allowedSorts.includes(sort_by) ? sort_by : 'created_at';
        const sortDir = sort_order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const countResult = await pool.query(`SELECT COUNT(*) FROM customers ${whereClause}`, params);
        const total = parseInt(countResult.rows[0].count);

        params.push(limit, offset);
        const result = await pool.query(
            `SELECT customer_id, customer_type, full_name, email, phone, city, state, 
              loyalty_points, total_purchases, last_purchase_date, is_active, created_at
       FROM customers ${whereClause} 
       ORDER BY ${sortCol} ${sortDir} 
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
 * Get single customer
 * GET /api/v1/customers/:id
 */
const getCustomer = async (req, res, next) => {
    try {
        const { id } = req.params;

        const cached = await cacheGet(`customer:${id}`);
        if (cached) return successResponse(res, cached);

        const result = await pool.query(
            `SELECT customer_id, customer_type, full_name, email, phone, address, city, state, pincode,
              loyalty_points, total_purchases, last_purchase_date, is_active, created_at
       FROM customers WHERE customer_id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Customer not found', 404);
        }

        await cacheSet(`customer:${id}`, result.rows[0], 300);

        return successResponse(res, result.rows[0]);
    } catch (error) {
        next(error);
    }
};

/**
 * Create new customer
 * POST /api/v1/customers
 */
const createCustomer = async (req, res, next) => {
    try {
        const {
            customer_type, full_name, email, phone, address, city, state, pincode, password,
        } = req.body;

        // Convert empty strings to null to avoid DB constraint issues
        const clean = (v) => (v === '' || v === undefined) ? null : v;

        let passwordHash = null;
        if (password && customer_type !== 'offline') {
            passwordHash = await bcrypt.hash(password, 12);
        }

        const result = await pool.query(
            `INSERT INTO customers (customer_type, full_name, email, phone, address, city, state, pincode, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING customer_id, customer_type, full_name, email, phone, city, state, created_at`,
            [customer_type || 'offline', full_name, clean(email), phone, clean(address), clean(city), clean(state), clean(pincode), passwordHash]
        );

        await cacheDelPattern('customer:*');

        return createdResponse(res, result.rows[0], 'Customer created successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Update customer
 * PUT /api/v1/customers/:id
 */
const updateCustomer = async (req, res, next) => {
    try {
        const { id } = req.params;
        const {
            customer_type, full_name, email, phone, address, city, state, pincode, is_active,
        } = req.body;

        const result = await pool.query(
            `UPDATE customers SET
        customer_type = COALESCE($1, customer_type),
        full_name = COALESCE($2, full_name),
        email = COALESCE($3, email),
        phone = COALESCE($4, phone),
        address = COALESCE($5, address),
        city = COALESCE($6, city),
        state = COALESCE($7, state),
        pincode = COALESCE($8, pincode),
        is_active = COALESCE($9, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE customer_id = $10
      RETURNING customer_id, customer_type, full_name, email, phone, city, state, is_active`,
            [customer_type, full_name, email, phone, address, city, state, pincode, is_active, id]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Customer not found', 404);
        }

        await cacheDelPattern('customer:*');

        return successResponse(res, result.rows[0], 'Customer updated successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Delete customer (soft delete)
 * DELETE /api/v1/customers/:id
 */
const deleteCustomer = async (req, res, next) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            'UPDATE customers SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE customer_id = $1 RETURNING customer_id',
            [id]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Customer not found', 404);
        }

        await cacheDelPattern('customer:*');

        return successResponse(res, null, 'Customer deleted successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Get customer purchase history
 * GET /api/v1/customers/:id/history
 */
const getCustomerHistory = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        const countResult = await pool.query(
            'SELECT COUNT(*) FROM transactions WHERE customer_id = $1',
            [id]
        );
        const total = parseInt(countResult.rows[0].count);

        const result = await pool.query(
            `SELECT t.*, 
              json_agg(json_build_object(
                'item_name', ti.item_name,
                'quantity', ti.quantity,
                'unit_price', ti.unit_price,
                'line_total', ti.line_total
              )) as items
       FROM transactions t
       LEFT JOIN transaction_items ti ON t.transaction_id = ti.transaction_id
       WHERE t.customer_id = $1
       GROUP BY t.transaction_id
       ORDER BY t.transaction_date DESC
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
 * Search customers
 * GET /api/v1/customers/search
 */
const searchCustomers = async (req, res, next) => {
    try {
        const { q } = req.query;

        if (!q || q.length < 1) {
            return errorResponse(res, 'Search query is required', 400);
        }

        const result = await pool.query(
            `SELECT customer_id, customer_type, full_name, email, phone, city, loyalty_points, total_purchases
       FROM customers 
       WHERE is_active = true AND (
         full_name ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1
       )
       ORDER BY full_name LIMIT 25`,
            [`%${q}%`]
        );

        return successResponse(res, result.rows, `${result.rows.length} customers found`);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getCustomers,
    getCustomer,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    getCustomerHistory,
    searchCustomers,
};
