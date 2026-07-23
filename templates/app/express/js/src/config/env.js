"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
exports.env = {
    APP_PORT: Number(process.env.APP_PORT || 3000),
    DATABASE_URL: process.env.DATABASE_URL || ''
};
