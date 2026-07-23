"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildFilters = buildFilters;
function transformPathToString(query = {}, result = {}, parentPath) {
    for (const key in query) {
        const value = query[key];
        const nextPath = parentPath ? `${parentPath}.${key}` : key;
        if (typeof value === 'object' && value !== null && '$elemMatch' in value) {
            ;
            result[nextPath] = {
                $elemMatch: transformPathToString(value.$elemMatch)
            };
        }
        else if (typeof value === 'object' &&
            value !== null &&
            !('$lte' in value) &&
            !('$gte' in value)) {
            transformPathToString(value, result, nextPath);
        }
        else {
            ;
            result[nextPath] = value;
        }
    }
    return result;
}
function buildStageOneFilters(filter) {
    const query = {};
    for (const key in filter) {
        const value = filter[key];
        if (!Array.isArray(value) &&
            value &&
            typeof value === 'object' &&
            'elements' in value &&
            typeof value.elements === 'object' &&
            value.elements !== null) {
            ;
            query[key] = {
                $elemMatch: buildStageOneFilters(value.elements)
            };
        }
        else if (value &&
            typeof value === 'object' &&
            ('min' in value || 'max' in value)) {
            const { min, max } = value;
            const rangeQuery = {};
            if (min !== undefined && !Number.isNaN(Number(min))) {
                rangeQuery.$gte = Number(min);
            }
            if (max !== undefined && !Number.isNaN(Number(max))) {
                rangeQuery.$lte = Number(max);
            }
            ;
            query[key] = rangeQuery;
        }
        else if (value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            value !== null) {
            ;
            query[key] = buildStageOneFilters(value);
        }
        else {
            ;
            query[key] = value;
        }
    }
    return query;
}
function buildFilters(filter) {
    const stageOne = buildStageOneFilters(filter);
    return transformPathToString(stageOne);
}
