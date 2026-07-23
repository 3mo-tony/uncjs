import { PaginationQuery } from '@types'

/** Lightweight where helper for Sequelize where clauses. */
export function buildWhere<T extends Record<string, unknown>>(
  filter?: T
): T | Record<string, never> {
  return filter ?? {}
}

export function getPaginationData<T>(query: PaginationQuery<T>) {
  const pageNumber = Number(query.page) || 1
  let limitNumber = Number(query.limit) || 10
  if (limitNumber > 100) limitNumber = 100
  if (limitNumber < 1) limitNumber = 1

  const order = query.sort
    ? Object.entries(query.sort).map(([key, value]) => [
        key,
        value === 1 || value === 'ASC' ? 'ASC' : 'DESC'
      ])
    : [['createdAt', 'DESC']]

  return {
    page: pageNumber,
    limit: limitNumber,
    offset: (pageNumber - 1) * limitNumber,
    order,
    where: buildWhere((query.filter ?? {}) as Record<string, unknown>)
  }
}
