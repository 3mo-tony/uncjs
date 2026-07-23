"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.globalErrorHandler = void 0;
const _constants_1 = require("@constants");
const _utils_1 = require("@utils");
const handleSequelizeValidationError = (err) => {
    const errors = (err.errors || []).map((error) => error.message);
    return new _utils_1.AppError(errors.join(' \n ') || err.message, 400);
};
const handleSequelizeDatabaseError = (err) => {
    const type = err.message?.split('type ')[1];
    const errMsg = type
        ? `Invalid input data for ${type}`
        : err.message || 'Database error';
    return new _utils_1.AppError(errMsg, 400);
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
    if (err.name === 'SequelizeValidationError')
        error = handleSequelizeValidationError(error);
    if (err.name === 'SequelizeUniqueConstraintError')
        error = handleSequelizeValidationError(error);
    if (err.name === 'SequelizeDatabaseError')
        error = handleSequelizeDatabaseError(error);
    if (err.name === 'JsonWebTokenError')
        error = handleJWTError();
    if (err.name === 'TokenExpiredError')
        error = handleJWTExpiredError();
    sendError(error, req, res);
};
exports.globalErrorHandler = globalErrorHandler;
