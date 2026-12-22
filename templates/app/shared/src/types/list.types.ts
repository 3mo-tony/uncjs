/** Result of a list schema. Everything else in it is a filter. */
export interface ListQuery {
  page: number
  limit: number
  sort: string
  include?: string[]
  [filter: string]: unknown
}
