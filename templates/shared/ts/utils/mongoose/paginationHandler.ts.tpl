import { Filter, PaginationQuery } from '@types'
import { RootFilterQuery, SortOrder } from 'mongoose'

import { buildFilters } from './buildFilter'

const processSortValue = (value: unknown): SortOrder => {
  const numberValue = Number(value)
  return numberValue === 1 || numberValue === -1 ? numberValue : -1
}

const buildSortQuery = (
  obj: Record<string, unknown> | unknown,
  parentKey = ''
): Record<string, SortOrder> => {
  if (typeof obj !== 'object' || obj === null) {
    return { [parentKey]: processSortValue(obj) }
  }

  return Object.entries(obj as Record<string, unknown>).reduce(
    (acc, [key, value]) => {
      const currentKey = parentKey ? `${parentKey}.${key}` : key
      if (typeof value === 'object' && value !== null) {
        return { ...acc, ...buildSortQuery(value, currentKey) }
      }
      return { ...acc, [currentKey]: processSortValue(value) }
    },
    {} as Record<string, SortOrder>
  )
}

export function getPaginationData<T>(query: PaginationQuery<T>) {
  const { page, limit, sort } = query
  const pageNumber = Number(page) || 1
  let limitNumber = Number(limit) || 10

  if (limitNumber > 100) limitNumber = 100
  if (limitNumber < 1) limitNumber = 1

  let filter: RootFilterQuery<T> = {}
  if (query.filter) {
    filter = { ...buildFilters(query.filter as Filter<T>) }
  }
  if (query.text) {
    ;(filter as Record<string, unknown>)['$text'] = {
      $search: query.text,
      $caseSensitive: false
    }
  }

  const sortQuery = sort
    ? buildSortQuery(sort)
    : ({ createdAt: -1 } as Record<string, SortOrder>)

  return { limit: limitNumber, page: pageNumber, sort: sortQuery, filter }
}
