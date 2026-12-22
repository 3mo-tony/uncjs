import { MESSAGES } from '@constants'

import { AppError } from './app-error.class'

/** Errors caused by the request. Anything else is a bug or an outage, so it stays a 500. */
export function mapDatabaseError(err: any): AppError | undefined {
  const fields = (err?.errors || []).map((error: any) => error.path).join(', ')

  switch (err?.name) {
    case 'SequelizeUniqueConstraintError':
      return new AppError(MESSAGES.duplicate(fields), 409)
    case 'SequelizeValidationError':
      return new AppError(MESSAGES.invalid(fields), 400)
    case 'SequelizeForeignKeyConstraintError':
      return new AppError(MESSAGES.REQUEST.INVALID_REFERENCE, 400)
    case 'SequelizeDatabaseError':
      // PostgreSQL codes starting with 22 mean a value has the wrong type or size.
      return err.original?.code?.startsWith('22')
        ? new AppError(MESSAGES.REQUEST.INVALID_INPUT, 400)
        : undefined
    default:
      return undefined
  }
}
