/**
 * Standard API Response Helpers
 */

const successResponse = (res, data, message = 'Success', statusCode = 200) => {
    return res.status(statusCode).json({
        success: true,
        message,
        data,
    });
};

const createdResponse = (res, data, message = 'Created successfully') => {
    return res.status(201).json({
        success: true,
        message,
        data,
    });
};

const paginatedResponse = (res, data, pagination, message = 'Success') => {
    return res.status(200).json({
        success: true,
        message,
        data,
        pagination,
    });
};

const errorResponse = (res, message = 'Something went wrong', statusCode = 500) => {
    return res.status(statusCode).json({
        success: false,
        message,
    });
};

module.exports = {
    successResponse,
    createdResponse,
    paginatedResponse,
    errorResponse,
};
