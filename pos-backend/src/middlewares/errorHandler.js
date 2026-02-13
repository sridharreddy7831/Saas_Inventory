/**
 * Global error handling middleware
 */
const errorHandler = (err, req, res, _next) => {
    console.error(`❌ Error: ${err.message}`);

    if (process.env.NODE_ENV === 'development') {
        console.error(err.stack);
    }

    // PostgreSQL specific errors
    if (err.code === '23505') {
        return res.status(409).json({
            success: false,
            message: 'Duplicate entry. This record already exists.',
            field: err.detail,
        });
    }

    if (err.code === '23503') {
        return res.status(400).json({
            success: false,
            message: 'Referenced record not found.',
            field: err.detail,
        });
    }

    if (err.code === '23514') {
        return res.status(400).json({
            success: false,
            message: 'Data validation failed. Check constraint violation.',
            field: err.detail,
        });
    }

    // Multer errors
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            success: false,
            message: 'File too large. Maximum size is 5MB.',
        });
    }

    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
            success: false,
            message: 'Unexpected file field.',
        });
    }

    // Default error
    const statusCode = err.statusCode || 500;
    const message = err.statusCode ? err.message : 'Internal server error';

    res.status(statusCode).json({
        success: false,
        message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
};

/**
 * 404 Not Found handler
 */
const notFound = (req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
};

module.exports = { errorHandler, notFound };
