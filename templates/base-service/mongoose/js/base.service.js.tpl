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
    withSoftDelete(filter, includeDeleted) {
        if (includeDeleted)
            return filter;
        return { ...filter, deletedAt: null };
    }
    async findAll(filter, extraConfig = {}) {
        const { sort = { createdAt: -1 }, limit = 10, page = 1, populateFields = [], select, includeDeleted = false } = extraConfig;
        const softFilter = this.withSoftDelete(filter, includeDeleted);
        let query = this.model
            .find(softFilter)
            .sort(sort)
            .limit(limit)
            .skip((page - 1) * limit)
            .populate(populateFields);
        if (select) {
            query = query.select(select);
        }
        const results = await query.exec();
        const totalResults = await this.count(filter, { includeDeleted });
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
        const { throwErrorIf = _types_1.ActionToTakeIf.NothingToDo, populateFields = [], sort = { createdAt: -1 }, select, includeDeleted = false, session = null } = extraConfig;
        let query = this.model
            .findOne(this.withSoftDelete(filter, includeDeleted))
            .sort(sort)
            .populate(populateFields)
            .session(session);
        if (select) {
            query = query.select(select);
        }
        const result = await query.exec();
        if (throwErrorIf === _types_1.ActionToTakeIf.NotFound && !result) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.notFound(this.modelName), 404);
        }
        if (throwErrorIf === _types_1.ActionToTakeIf.Found && result) {
            throw new _utils_1.AppError(_constants_1.MESSAGES.alreadyExists(this.modelName), 400);
        }
        return result;
    }
    async count(filter, extraConfig = {}) {
        return this.model.countDocuments(this.withSoftDelete(filter, extraConfig.includeDeleted));
    }
    async create(item, _extraConfig = {}) {
        return this.model.create(item);
    }
    async update(filter, item, extraConfig = {}) {
        const document = await this.model.findOneAndUpdate(this.withSoftDelete(filter, extraConfig.includeDeleted), item, { new: true, session: extraConfig.session });
        if (!document ||
            extraConfig.throwErrorIf === _types_1.ActionToTakeIf.NotFound) {
            if (!document) {
                throw new _utils_1.AppError(_constants_1.MESSAGES.notFound(this.modelName), 404);
            }
        }
        return document;
    }
    async delete(filter, extraConfig = {}) {
        await this.model.findOneAndUpdate(this.withSoftDelete(filter, extraConfig.includeDeleted), { deletedAt: new Date() }, { session: extraConfig.session });
    }
    async hardDelete(filter, _extraConfig) {
        await this.model.deleteOne(filter);
    }
    async deleteAll(filter, extraConfig = {}) {
        const results = await this.model.find(this.withSoftDelete(filter, extraConfig.includeDeleted));
        await this.model.updateMany(filter, { deletedAt: new Date() });
        return results;
    }
}
exports.BaseService = BaseService;
