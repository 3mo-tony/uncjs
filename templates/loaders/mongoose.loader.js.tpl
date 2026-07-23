"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseLoader = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
class DatabaseLoader {
    async authenticate() {
        const uri = process.env.DATABASE_URL || 'mongodb://127.0.0.1:27017/app';
        await mongoose_1.default.connect(uri);
    }
    getConnection() {
        return mongoose_1.default.connection;
    }
}
exports.databaseLoader = new DatabaseLoader();
