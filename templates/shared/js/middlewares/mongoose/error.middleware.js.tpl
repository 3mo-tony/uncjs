"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.globalErrorHandler = void 0;
const _constants_1 = require("@constants");
const _utils_1 = require("@utils");
const handleCastErrorDB = (err) => {
    const message = `Invalid ${err.path}: ${err.value}.`;
    return new _utils_1.AppError(message, 400);
};
const handleDuplicateFieldsDB = (err) => {
    const match = err.message?.match(/(["'])(\\?.)*?\1/);
    const value = match?.[0] ?? 'unknown';
    const message = `Duplicate field value: ${value}. Please use another value.`;
    return new _utils_1.AppError(message, 400);
};
const handleValidationErrorDB = (err) => {
    const errors = Object.values(err.errors || {}).map((el) => el.message);
    const message = `Invalid input data. ${errors.join('. ')}`;
    return new _utils_1.AppError(message, 400);
};
const handleJWTError = () => new _utils_1.AppError(_constants_1.MESSAGES.invalid('token'), 401);
const handleJWTExpiredError = () => new _utils_1.AppError(_constants_1.MESSAGES.AUTH.EXPIRED_TOKEN, 401);
const sendError = (err, _req, res) => {
    if (err.isOperational) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message,
            data: err.validationErrors
        });
    }
    _utils_1.logger.error(err);
    return res.status(500).json({
        success: false,
        message: _constants_1.MESSAGES.GENERAL_ERROR.INTERNAL_SERVER_ERROR,
        data: err.validationErrors
    });
};
const globalErrorHandler = (err, req, res, _next) => {
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'failed';
    let error = Object.assign(err, {});
    error.message = err.message;
    if (err.name === 'CastError')
        error = handleCastErrorDB(error);
    if (err.code === 11000)
        error = handleDuplicateFieldsDB(err);
    if (err.name === 'ValidationError')
        error = handleValidationErrorDB(error);
    if (err.name === 'JsonWebTokenError')
        error = handleJWTError();
    if (err.name === 'TokenExpiredError')
        error = handleJWTExpiredError();
    sendError(error, req, res);
};
exports.globalErrorHandler = globalErrorHandler;
