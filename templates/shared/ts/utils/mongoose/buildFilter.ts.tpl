import { Filter } from '@types'
import { RootFilterQuery } from 'mongoose'

function transformPathToString<T>(
  query: RootFilterQuery<T> = {},
  result: RootFilterQuery<T> = {},
  parentPath?: string
): RootFilterQuery<T> {
  for (const key in query) {
    const value = query[key as keyof typeof query]
    const nextPath = parentPath ? `${parentPath}.${key}` : key
    if (typeof value === 'object' && value !== null && '$elemMatch' in value) {
      ;(result as Record<string, unknown>)[nextPath] = {
        $elemMatch: transformPathToString(
          (value as { $elemMatch: RootFilterQuery<T> }).$elemMatch
        )
      }
    } else if (
      typeof value === 'object' &&
      value !== null &&
      !('$lte' in value) &&
      !('$gte' in value)
    ) {
      transformPathToString(value as RootFilterQuery<T>, result, nextPath)
    } else {
      ;(result as Record<string, unknown>)[nextPath] = value
    }
  }
  return result
}

function buildStageOneFilters<T>(filter: Filter<T>): RootFilterQuery<T> {
  const query: RootFilterQuery<T> = {}

  for (const key in filter) {
    const value = filter[key]
    if (
      !Array.isArray(value) &&
      value &&
      typeof value === 'object' &&
      'elements' in value &&
      typeof (value as { elements: unknown }).elements === 'object' &&
      (value as { elements: unknown }).elements !== null
    ) {
      ;(query as Record<string, unknown>)[key] = {
        $elemMatch: buildStageOneFilters(
          (value as { elements: Filter<T> }).elements
        )
      }
    } else if (
      value &&
      typeof value === 'object' &&
      ('min' in value || 'max' in value)
    ) {
      const { min, max } = value as { min?: number; max?: number }
      const rangeQuery: Record<string, number> = {}
      if (min !== undefined && !Number.isNaN(Number(min))) {
        rangeQuery.$gte = Number(min)
      }
      if (max !== undefined && !Number.isNaN(Number(max))) {
        rangeQuery.$lte = Number(max)
      }
      ;(query as Record<string, unknown>)[key] = rangeQuery
    } else if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      value !== null
    ) {
      ;(query as Record<string, unknown>)[key] = buildStageOneFilters(
        value as Filter<T>
      )
    } else {
      ;(query as Record<string, unknown>)[key] = value
    }
  }
  return query
}

export function buildFilters<T>(filter: Filter<T>): RootFilterQuery<T> {
  const stageOne = buildStageOneFilters(filter)
  return transformPathToString(stageOne)
}
