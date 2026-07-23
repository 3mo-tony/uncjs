"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseLoader = void 0;
exports.default = loaders;
exports.getDatabaseConnection = getDatabaseConnection;
const database_loader_1 = require("./database.loader");
Object.defineProperty(exports, "databaseLoader", { enumerable: true, get: function () { return database_loader_1.databaseLoader; } });
async function loaders() {
    await database_loader_1.databaseLoader.authenticate();
}
function getDatabaseConnection() {
    return database_loader_1.databaseLoader.getConnection();
}
