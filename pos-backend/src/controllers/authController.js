/**
 * Authentication Controller
 * Handles user registration, login, logout, token refresh, and password reset
 */
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { successResponse, createdResponse, errorResponse } = require('../utils/response');

const SALT_ROUNDS = 12;

/**
 * Register a new user
 * POST /api/v1/auth/register
 */
const register = async (req, res, next) => {
    try {
        const { username, email, password, full_name, role } = req.body;

        // Only admins can create manager/admin accounts
        if (req.user && req.user.role !== 'admin' && (role === 'admin' || role === 'manager')) {
            return errorResponse(res, 'Only admins can create admin or manager accounts', 403);
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        const result = await pool.query(
            `INSERT INTO users (username, email, password_hash, full_name, role) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING user_id, username, email, full_name, role, created_at`,
            [username, email, passwordHash, full_name, role || 'cashier']
        );

        return createdResponse(res, result.rows[0], 'User registered successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Login user
 * POST /api/v1/auth/login
 */
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // Find user by email
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 'Invalid email or password', 401);
        }

        const user = result.rows[0];

        if (!user.is_active) {
            return errorResponse(res, 'Account is deactivated. Contact administrator.', 403);
        }

        // Verify password
        const isValid = await bcrypt.compare(password, user.password_hash);
        if (!isValid) {
            return errorResponse(res, 'Invalid email or password', 401);
        }

        // Generate session ID for single-device login enforcement
        const { v4: uuidv4 } = require('uuid');
        const sessionId = uuidv4();

        // Update user with new session ID
        await pool.query(
            'UPDATE users SET current_session_id = $1, last_login_at = CURRENT_TIMESTAMP WHERE user_id = $2',
            [sessionId, user.user_id]
        );

        // Generate tokens with session ID
        const accessToken = jwt.sign(
            { userId: user.user_id, role: user.role, sessionId },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRE || '15m' }
        );

        const refreshToken = jwt.sign(
            { userId: user.user_id },
            process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d' }
        );

        // Invalidate all previous refresh tokens to enforce single session
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = $1', [user.user_id]);

        // Store new refresh token
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);

        await pool.query(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
            [user.user_id, refreshToken, expiresAt]
        );

        // Update last login (Already done within session update query above)
        /* await pool.query(
            'UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE user_id = $1',
            [user.user_id]
        ); */

        return successResponse(res, {
            user: {
                userId: user.user_id,
                username: user.username,
                email: user.email,
                fullName: user.full_name,
                role: user.role,
            },
            accessToken,
            refreshToken,
        }, 'Login successful');
    } catch (error) {
        next(error);
    }
};

/**
 * Logout user
 * POST /api/v1/auth/logout
 */
const logout = async (req, res, next) => {
    try {
        const { refreshToken } = req.body;

        if (refreshToken) {
            await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
        }

        // Also delete all expired tokens (cleanup)
        await pool.query('DELETE FROM refresh_tokens WHERE expires_at < CURRENT_TIMESTAMP');

        return successResponse(res, null, 'Logged out successfully');
    } catch (error) {
        next(error);
    }
};

/**
 * Refresh access token
 * POST /api/v1/auth/refresh-token
 */
const refreshToken = async (req, res, next) => {
    try {
        const { refreshToken: token } = req.body;

        if (!token) {
            return errorResponse(res, 'Refresh token required', 400);
        }

        // Verify the refresh token
        const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);

        // Check if token exists in database
        const tokenResult = await pool.query(
            'SELECT * FROM refresh_tokens WHERE token = $1 AND expires_at > CURRENT_TIMESTAMP',
            [token]
        );

        if (tokenResult.rows.length === 0) {
            return errorResponse(res, 'Invalid or expired refresh token', 401);
        }

        // Get user
        const userResult = await pool.query(
            'SELECT user_id, role, is_active FROM users WHERE user_id = $1',
            [decoded.userId]
        );

        if (userResult.rows.length === 0 || !userResult.rows[0].is_active) {
            return errorResponse(res, 'User not found or deactivated', 401);
        }

        const user = userResult.rows[0];

        // Generate new access token
        const newAccessToken = jwt.sign(
            { userId: user.user_id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRE || '15m' }
        );

        return successResponse(res, { accessToken: newAccessToken }, 'Token refreshed successfully');
    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return errorResponse(res, 'Invalid refresh token', 401);
        }
        next(error);
    }
};

/**
 * Forgot password - generate reset token
 * POST /api/v1/auth/forgot-password
 */
const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;

        const result = await pool.query('SELECT user_id, email FROM users WHERE email = $1', [email]);

        if (result.rows.length === 0) {
            // Don't reveal whether user exists
            return successResponse(res, null, 'If this email exists, a reset link has been sent');
        }

        // Generate reset token (valid for 1 hour)
        const resetToken = jwt.sign(
            { userId: result.rows[0].user_id, purpose: 'password_reset' },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        // In production, send this via email
        // For now, return it (development only)
        const responseData = process.env.NODE_ENV === 'development' ? { resetToken } : null;

        return successResponse(res, responseData, 'If this email exists, a reset link has been sent');
    } catch (error) {
        next(error);
    }
};

/**
 * Reset password with token
 * POST /api/v1/auth/reset-password
 */
const resetPassword = async (req, res, next) => {
    try {
        const { token, newPassword } = req.body;

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.purpose !== 'password_reset') {
            return errorResponse(res, 'Invalid reset token', 400);
        }

        const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

        await pool.query(
            'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2',
            [passwordHash, decoded.userId]
        );

        // Invalidate all refresh tokens for this user
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = $1', [decoded.userId]);

        return successResponse(res, null, 'Password reset successfully');
    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return errorResponse(res, 'Invalid or expired reset token', 400);
        }
        next(error);
    }
};

module.exports = {
    register,
    login,
    logout,
    refreshToken,
    forgotPassword,
    resetPassword,
};
