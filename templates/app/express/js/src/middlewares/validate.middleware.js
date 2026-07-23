"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMiddleware = validateMiddleware;
function validateMiddleware(schema) {
    return (req, _res, next) => {
        schema.parse(req.body);
        next();
    };
}
