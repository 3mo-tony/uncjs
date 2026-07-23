"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseLoader = void 0;
const sequelize_1 = require("sequelize");
class DatabaseLoader {
    constructor() {
        this.connection = null;
    }
    async authenticate() {
        this.connection = new sequelize_1.Sequelize(process.env.DATABASE_URL || '', {
            dialect: 'postgres',
            logging: false
        });
        await this.connection.authenticate();
    }
    getConnection() {
        if (!this.connection) {
            throw new Error('Database connection is not initialized');
        }
        return this.connection;
    }
}
exports.databaseLoader = new DatabaseLoader();
