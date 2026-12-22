import { Message } from '../constants/messages'
import { defaultLocale, Locale, locales } from '../locales'

const isLocale = (value: string): value is Locale =>
  Object.prototype.hasOwnProperty.call(locales, value)

/** Picks the best supported language from an Accept-Language header. */
export function resolveLocale(acceptLanguage: string | undefined): Locale {
  const preferred = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...options] = part.trim().toLowerCase().split(';')
      const quality = options.find((option) => option.trim().startsWith('q='))
      return {
        language: tag.split('-')[0]!,
        quality: quality ? Number(quality.trim().slice(2)) : 1
      }
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .map(({ language }) => language)
    .find(isLocale)
  return preferred ?? defaultLocale
}

/** Plain strings are returned as they are, so custom errors need no translation. */
export function translate(message: string | Message, locale: Locale): string {
  if (typeof message === 'string') return message
  const { messages, names } = locales[locale]
  return messages[message.key].replace(/\{(\w+)\}/g, (_match, param: string) => {
    const value = message.params?.[param] ?? ''
    return names[value] ?? value
  })
}
