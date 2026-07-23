import { PaginationQuery } from '@types'

/** Lightweight where helper for Prisma query objects. */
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

  const orderBy = query.sort
    ? Object.entries(query.sort).map(([key, value]) => ({
        [key]: value === 1 || value === 'ASC' ? 'asc' : 'desc'
      }))
    : [{ createdAt: 'desc' as const }]

  return {
    page: pageNumber,
    limit: limitNumber,
    skip: (pageNumber - 1) * limitNumber,
    take: limitNumber,
    orderBy,
    where: buildWhere((query.filter ?? {}) as Record<string, unknown>)
  }
}
