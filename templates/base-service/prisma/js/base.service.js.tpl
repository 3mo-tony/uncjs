"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseService = void 0;
const _constants_1 = require("@constants");
const _types_1 = require("@types");
const _utils_1 = require("@utils");
class BaseService {
    constructor(delegate, modelName) {
        this.delegate = delegate;
        this.modelName = modelName;
    }
    withSoftDelete(where = {}, includeDeleted) {
        if (includeDeleted)
            return where;
        return { ...where, deletedAt: null };
    }
    async findAll(where = {}, extraConfig = {}) {
        const { orderBy = { createdAt: 'desc' }, limit = 10, page = 1, include, select, includeDeleted = false } = extraConfig;
        const softWhere = this.withSoftDelete(where, includeDeleted);
        const results = await this.delegate.findMany({
            where: softWhere,
            orderBy,
            take: limit,
            skip: (page - 1) * limit,
            ...(include ? { include } : {}),
            ...(select ? { select } : {})
        });
        const totalResults = await this.count(where, { includeDeleted });
        return {
            results,
            page,
            limit,
            totalResults,
            totalPages: Math.ceil(totalResults / limit)
        };
    }
    async readOne(where, extraConfig = {}) {
        _utils_1.logger.info('Filter', { where });
        const { throwErrorIf = _types_1.ActionToTakeIf.NothingToDo, include, select, orderBy = { createdAt: 'desc' }, includeDeleted = false } = extraConfig;
        const result = await this.delegate.findFirst({
            where: this.withSoftDelete(where, includeDeleted),
            orderBy,
            ...(include ? { include } : {}),
            ...(select ? { select } : {})
        });
        if (throwErrorIf === _types_1.ActionToTakeIf.NotFound && !result) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.notFound(this.modelName), 404);
        }
        if (throwErrorIf === _types_1.ActionToTakeIf.Found && result) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.alreadyExists(this.modelName), 400);
        }
        return result;
    }
    async count(where = {}, extraConfig = {}) {
        return this.delegate.count({
            where: this.withSoftDelete(where, extraConfig.includeDeleted)
        });
    }
    async create(data, extraConfig = {}) {
        return this.delegate.create({
            data,
            ...(extraConfig.include ? { include: extraConfig.include } : {})
        });
    }
    async update(where, data, extraConfig = {}) {
        const existing = await this.readOne(where, {
            includeDeleted: extraConfig.includeDeleted,
            throwErrorIf: _types_1.ActionToTakeIf.NotFound
        });
        return this.delegate.update({
            where: { id: existing.id },
            data,
            ...(extraConfig.include ? { include: extraConfig.include } : {})
        });
    }
    async delete(where, extraConfig = {}) {
        const existing = await this.readOne(where, {
            includeDeleted: extraConfig.includeDeleted,
            throwErrorIf: _types_1.ActionToTakeIf.NotFound
        });
        return this.delegate.update({
            where: { id: existing.id },
            data: { deletedAt: new Date() }
        });
    }
    async hardDelete(where, extraConfig = {}) {
        const existing = await this.readOne(where, {
            includeDeleted: true,
            throwErrorIf: _types_1.ActionToTakeIf.NotFound
        });
        return this.delegate.delete({
            where: { id: existing.id }
        });
    }
    async deleteAll(where, extraConfig = {}) {
        const results = await this.delegate.findMany({
            where: this.withSoftDelete(where, extraConfig.includeDeleted)
        });
        await this.delegate.updateMany({
            where: this.withSoftDelete(where, extraConfig.includeDeleted),
            data: { deletedAt: new Date() }
        });
        return results;
    }
}
exports.BaseService = BaseService;
