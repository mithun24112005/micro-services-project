import logger from '../utils/logger.js';

const errorHandler = (error, req, res, next) => {
    logger.error('Unhandled chat request error', {
        requestId: req.requestId,
        error: error.message,
        stack: error.stack,
    });

    const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    return res.status(status).json({
        success: false,
        error: error.code || 'INTERNAL_ERROR',
        message: status >= 500 ? 'Internal server error' : error.message,
    });
};

export default errorHandler;
