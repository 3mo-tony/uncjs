export type Extendable<T> = string | T

export type Filter<T> = {
  [K in keyof T]?: T[K] extends number | Date
    ? { min?: T[K]; max?: T[K] }
    : T[K] extends Array<infer U>
      ? { elements: Filter<U> }
      : T[K] extends object | undefined
        ? Filter<T[K]>
        : T[K] extends Extendable<any>
          ? string
          : T[K]
}

export type FieldsPop<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? FieldsPop<U> | true
    : T[K] extends Extendable<infer U>
      ? FieldsPop<U> | true
      : true
}

export type SortOrder = 1 | -1 | 'ASC' | 'DESC'

export interface PaginationQuery<T> {
  page?: string
  limit?: string
  sort?: Record<string, SortOrder>
  filter?: Filter<T>
  text?: string
  showFields?: FieldsPop<T>
}

export interface PaginationResponse<T> {
  items: T[]
  total: number
  limit: number
  page: number
  totalPages: number
  nextPage?: number
  hasNext?: boolean
}
