"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseService = void 0;
const _constants_1 = require("@constants");
const _types_1 = require("@types");
const _utils_1 = require("@utils");
class BaseService {
    constructor(model, modelName) {
        this.model = model;
        this.modelName = modelName;
    }
    async findAll(filter, extraConfig = {}) {
        const { sort = [], limit = 10, page = 1, populateFields = [] } = extraConfig;
        const results = await this.model.findAll({
            where: {
                ...filter.where
            },
            include: populateFields,
            order: sort
        });
        const totalResults = await this.count(filter);
        return {
            results,
            page,
            limit,
            totalResults,
            totalPages: Math.ceil(totalResults / limit)
        };
    }
    async readOne(filter, extraConfig = {}) {
        _utils_1.logger.info('Filter', { filter });
        const { throwErrorIf = _types_1.ActionToTakeIf.NothingToDo, populateFields = [], sort = [['createdAt', 'DESC']], transaction = undefined } = extraConfig;
        const result = await this.model.findOne({
            where: filter.where,
            order: sort,
            include: populateFields,
            transaction
        });
        if (throwErrorIf === _types_1.ActionToTakeIf.NotFound && !result) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.notFound(this.modelName), 404);
        }
        if (throwErrorIf === _types_1.ActionToTakeIf.Found && result) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.alreadyExists(this.modelName), 400);
        }
        return result;
    }
    async count(filter) {
        const whereClause = 'where' in filter ? filter.where : filter.where;
        return this.model.count({
            where: whereClause
        });
    }
    async create(item, extraConfig = {}) {
        return this.model.create(item, {
            transaction: extraConfig.transaction
        });
    }
    async update(filter, item, extraConfig = {}) {
        let document = await this.model.findOne({
            where: filter.where,
            transaction: extraConfig.transaction
        });
        if (!document) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.notFound(this.modelName), 404);
        }
        await this.model.update(item, {
            where: {
                ...filter.where
            },
            transaction: extraConfig.transaction,
            individualHooks: true
        });
        document = await this.model.findOne({
            where: filter.where,
            transaction: extraConfig.transaction
        });
        if (extraConfig?.throwErrorIf === _types_1.ActionToTakeIf.NotFound &&
            !document) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.notFound(this.modelName), 404);
        }
        return document;
    }
    async delete(filter, extraConfig) {
        await this.model.destroy({
            where: filter.where,
            transaction: extraConfig?.transaction,
            individualHooks: true
        });
    }
    async deleteAll(filter, extraConfig) {
        const results = await this.model.findAll({
            where: filter.where,
            transaction: extraConfig?.transaction
        });
        await this.model.destroy({
            where: filter.where,
            transaction: extraConfig?.transaction
        });
        return results;
    }
}
exports.BaseService = BaseService;
