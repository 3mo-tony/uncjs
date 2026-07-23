"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSuccessResponse = sendSuccessResponse;
function sendSuccessResponse(res, payload, statusCode = 200) {
    return res.status(statusCode).json(payload);
}
