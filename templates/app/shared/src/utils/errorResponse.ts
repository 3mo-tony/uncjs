import { normalizeError } from './normalizeError'
import { resolveLocale, translate } from './translate'

/** Builds the response for any error, in the language the client asked for. */
export function errorResponse(err: unknown, acceptLanguage?: string) {
  const { statusCode, content, getIssues } = normalizeError(err)
  const locale = resolveLocale(acceptLanguage)
  return {
    statusCode,
    locale,
    body: {
      success: false,
      // Stays the same in every language, so clients can rely on it
      code: typeof content === 'string' ? undefined : content.key,
      message: translate(content, locale),
      data: getIssues(locale)
    }
  }
}
