import { MESSAGES } from '@constants'

import { Message } from '../constants/messages'
import { AppError } from './app-error.class'
import { logger } from './logger'
import { mapDatabaseError } from './mapDatabaseError'

// Errors raised by the HTTP framework itself, such as malformed JSON
const REQUEST_ERRORS: Record<number, Message> = {
  400: MESSAGES.REQUEST.MALFORMED,
  404: MESSAGES.REQUEST.ROUTE_NOT_FOUND,
  413: MESSAGES.REQUEST.TOO_LARGE,
  415: MESSAGES.REQUEST.UNSUPPORTED_MEDIA_TYPE
}

/** Turns anything that was thrown into an AppError that is safe to send to the client. */
export function normalizeError(err: any): AppError {
  if (err instanceof AppError) return err

  const databaseError = mapDatabaseError(err)
  if (databaseError) return databaseError

  if (err?.name === 'TokenExpiredError')
    return new AppError(MESSAGES.AUTH.EXPIRED_TOKEN, 401)
  if (err?.name === 'JsonWebTokenError' || err?.name === 'NotBeforeError')
    return new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)

  if (err?.statusCode >= 400 && err?.statusCode < 500)
    return new AppError(
      REQUEST_ERRORS[err.statusCode] ?? String(err.message),
      err.statusCode
    )

  logger.error(err)
  return new AppError(MESSAGES.GENERAL_ERROR.INTERNAL_SERVER_ERROR, 500)
}
