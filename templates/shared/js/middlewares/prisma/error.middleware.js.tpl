"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.globalErrorHandler = void 0;
const _constants_1 = require("@constants");
const _utils_1 = require("@utils");
const handlePrismaKnownRequestError = (err) => {
    switch (err.code) {
        case 'P2002': {
            const target = Array.isArray(err.meta?.target)
                ? err.meta.target.join(', ')
                : err.meta?.target || 'field';
            return new _utils_1.AppError(`Duplicate field value: ${target}. Please use another value.`, 400);
        }
        case 'P2025':
            return new _utils_1.AppError(_constants_1.MESSAGES.notFound('Record'), 404);
        case 'P2003':
            return new _utils_1.AppError('Related record not found (foreign key constraint).', 400);
        default:
            return new _utils_1.AppError(err.message || 'Database request failed.', 400);
    }
};
const handlePrismaValidationError = (err) => new _utils_1.AppError(err.message || 'Invalid input data.', 400);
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
    if (err.name === 'PrismaClientKnownRequestError')
        error = handlePrismaKnownRequestError(error);
    if (err.name === 'PrismaClientValidationError')
        error = handlePrismaValidationError(error);
    if (err.code?.startsWith?.('P') && err.name !== 'PrismaClientKnownRequestError')
        error = handlePrismaKnownRequestError(error);
    if (err.name === 'JsonWebTokenError')
        error = handleJWTError();
    if (err.name === 'TokenExpiredError')
        error = handleJWTExpiredError();
    sendError(error, req, res);
};
exports.globalErrorHandler = globalErrorHandler;
