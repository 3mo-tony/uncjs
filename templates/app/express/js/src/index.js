"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const _config_1 = require("@config");
const _loaders_1 = __importDefault(require("@loaders"));
const _utils_1 = require("@utils");
async function startServer() {
    const { server } = await (0, _loaders_1.default)();
    server.listen(_config_1.env.APP_PORT, () => {
        _utils_1.logger.info('Server is running', { port: _config_1.env.APP_PORT });
    });
}
startServer();
