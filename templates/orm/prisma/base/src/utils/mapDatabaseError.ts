import { MESSAGES } from '@constants'

import { AppError } from './app-error.class'

// https://www.prisma.io/docs/orm/reference/error-reference
const INVALID_VALUE = ['P2000', 'P2006', 'P2007', 'P2011', 'P2019', 'P2020']

/** Errors caused by the request. Anything else is a bug or an outage, so it stays a 500. */
export function mapDatabaseError(err: any): AppError | undefined {
  if (err?.name !== 'PrismaClientKnownRequestError') return undefined

  const cause = err.meta?.driverAdapterError?.cause

  if (err.code === 'P2002') {
    const fields =
      err.meta?.target ??
      cause?.constraint?.fields ??
      cause?.constraint?.index ??
      []
    return new AppError(MESSAGES.duplicate([fields].flat().join(', ')), 409)
  }
  if (err.code === 'P2025')
    return new AppError(MESSAGES.notFound('Record'), 404)
  if (err.code === 'P2003')
    return new AppError(MESSAGES.REQUEST.INVALID_REFERENCE, 400)
  // Value too long, out of range, or of the wrong type: 22xxx in PostgreSQL,
  // the listed numbers in MySQL.
  if (
    INVALID_VALUE.includes(err.code) ||
    /^(22\w{3}|1264|1292|1366|1406)$/.test(cause?.originalCode ?? '')
  )
    return new AppError(MESSAGES.REQUEST.INVALID_INPUT, 400)

  return undefined
}
