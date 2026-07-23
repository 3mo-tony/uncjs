"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPaginationData = getPaginationData;
const buildFilter_1 = require("./buildFilter");
const processSortValue = (value) => {
    const numberValue = Number(value);
    return numberValue === 1 || numberValue === -1 ? numberValue : -1;
};
const buildSortQuery = (obj, parentKey = '') => {
    if (typeof obj !== 'object' || obj === null) {
        return { [parentKey]: processSortValue(obj) };
    }
    return Object.entries(obj).reduce((acc, [key, value]) => {
        const currentKey = parentKey ? `${parentKey}.${key}` : key;
        if (typeof value === 'object' && value !== null) {
            return { ...acc, ...buildSortQuery(value, currentKey) };
        }
        return { ...acc, [currentKey]: processSortValue(value) };
    }, {});
};
function getPaginationData(query) {
    const { page, limit, sort } = query;
    const pageNumber = Number(page) || 1;
    let limitNumber = Number(limit) || 10;
    if (limitNumber > 100)
        limitNumber = 100;
    if (limitNumber < 1)
        limitNumber = 1;
    let filter = {};
    if (query.filter) {
        filter = { ...(0, buildFilter_1.buildFilters)(query.filter) };
    }
    if (query.text) {
        ;
        filter['$text'] = {
            $search: query.text,
            $caseSensitive: false
        };
    }
    const sortQuery = sort
        ? buildSortQuery(sort)
        : { createdAt: -1 };
    return { limit: limitNumber, page: pageNumber, sort: sortQuery, filter };
}
