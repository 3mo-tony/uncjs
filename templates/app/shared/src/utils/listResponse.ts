interface Page {
  results: unknown[]
  page: number
  limit: number
  totalResults: number
  totalPages: number
}

export function listResponse(message: string, items: Page) {
  const { results, page, limit, totalResults, totalPages } = items
  return {
    message,
    data: results,
    meta: { page, limit, total: totalResults, totalPages }
  }
}
