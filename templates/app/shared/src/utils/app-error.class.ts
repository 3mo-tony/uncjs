import { ZodError } from 'zod'

import { Message } from '../constants/messages'
import { defaultLocale, Locale } from '../locales'
import { translate } from './translate'

type Issues = ZodError['issues']

/** An expected error. Its message is sent to the client. */
export class AppError extends Error {
  readonly statusCode: number
  readonly content: string | Message
  /** Returns the validation errors in the client's language. */
  readonly getIssues: (locale: Locale) => Issues

  constructor(
    content: string | Message,
    statusCode = 500,
    getIssues: (locale: Locale) => Issues = () => []
  ) {
    super(translate(content, defaultLocale))
    this.name = 'AppError'
    this.content = content
    this.statusCode = statusCode
    this.getIssues = getIssues
  }
}
