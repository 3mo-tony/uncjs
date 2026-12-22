import { MESSAGES } from '@constants'

import { AppError } from './app-error.class'

/** Errors caused by the request. Anything else is a bug or an outage, so it stays a 500. */
export function mapDatabaseError(err: any): AppError | undefined {
  if (err?.name === 'CastError')
    return new AppError(MESSAGES.invalid(String(err.path)), 400)

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyValue || {}).join(', ')
    return new AppError(MESSAGES.duplicate(fields), 409)
  }

  if (err?.name === 'ValidationError' && err.errors) {
    const fields = Object.keys(err.errors).join(', ')
    return new AppError(MESSAGES.invalid(fields), 400)
  }

  return undefined
}
