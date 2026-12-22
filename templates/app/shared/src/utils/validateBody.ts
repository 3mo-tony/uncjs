import { MESSAGES } from '@constants'
import { ZodType } from 'zod'

import { locales } from '../locales'
import { AppError } from './app-error.class'

/** Returns the parsed body: unknown fields are dropped and dates are converted. */
export function validateBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body)
  if (!result.success) {
    throw new AppError(
      MESSAGES.REQUEST.INVALID_INPUT,
      400,
      (locale) =>
        schema.safeParse(body, { error: locales[locale].validation }).error
          ?.issues ?? []
    )
  }
  return result.data
}
