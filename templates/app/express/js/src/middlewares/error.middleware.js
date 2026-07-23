"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.globalErrorHandler = void 0;
const _utils_1 = require("@utils");
/** Placeholder replaced at init with ORM-specific handlers. */
const globalErrorHandler = (err, _req, res, _next) => {
    const statusCode = err.statusCode || 500;
    if (!(err instanceof _utils_1.AppError) && !err.isOperational) {
        _utils_1.logger.error(err);
    }
    res.status(statusCode).json({
        success: false,
        message: err.message || 'Something went wrong. Please try again later.',
        data: err.validationErrors
    });
};
exports.globalErrorHandler = globalErrorHandler;
