"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildWhere = buildWhere;
exports.getPaginationData = getPaginationData;
/** Lightweight where helper for Prisma query objects. */
function buildWhere(filter) {
    return filter ?? {};
}
function getPaginationData(query) {
    const pageNumber = Number(query.page) || 1;
    let limitNumber = Number(query.limit) || 10;
    if (limitNumber > 100)
        limitNumber = 100;
    if (limitNumber < 1)
        limitNumber = 1;
    const orderBy = query.sort
        ? Object.entries(query.sort).map(([key, value]) => ({
            [key]: value === 1 || value === 'ASC' ? 'asc' : 'desc'
        }))
        : [{ createdAt: 'desc' }];
    return {
        page: pageNumber,
        limit: limitNumber,
        skip: (pageNumber - 1) * limitNumber,
        take: limitNumber,
        orderBy,
        where: buildWhere((query.filter ?? {}))
    };
}
