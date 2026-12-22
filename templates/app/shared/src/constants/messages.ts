import { MessageKey } from '../locales/en'

/** A message that is translated when the response is sent. See src/locales. */
export interface Message {
  key: MessageKey
  params?: Record<string, string>
}

export const notFound = (name: string): Message => ({
  key: 'notFound',
  params: { name }
})

export const alreadyExists = (name: string): Message => ({
  key: 'alreadyExists',
  params: { name }
})

export const duplicate = (name: string): Message => ({
  key: 'duplicate',
  params: { name }
})

export const invalid = (name: string): Message => ({
  key: 'invalid',
  params: { name }
})

export const REQUEST = {
  INVALID_INPUT: { key: 'invalidInput' },
  INVALID_REFERENCE: { key: 'invalidReference' },
  MALFORMED: { key: 'malformedRequest' },
  ROUTE_NOT_FOUND: { key: 'routeNotFound' },
  TOO_LARGE: { key: 'payloadTooLarge' },
  UNSUPPORTED_MEDIA_TYPE: { key: 'unsupportedMediaType' }
} satisfies Record<string, Message>

export const SECURITY = {
  TOO_MANY_NESTED_FIELDS: { key: 'tooManyNestedFields' },
  TOO_MANY_REQUESTS: { key: 'tooManyRequests' }
} satisfies Record<string, Message>

export const AUTH = {
  LOGIN_REQUIRED: { key: 'loginRequired' },
  WRONG_CREDENTIALS: { key: 'wrongCredentials' },
  INVALID_TOKEN: { key: 'invalidToken' },
  EXPIRED_TOKEN: { key: 'expiredToken' },
  INVALID_LINK: { key: 'invalidLink' },
  FORBIDDEN: { key: 'forbidden' },
  EMAIL_NOT_VERIFIED: { key: 'emailNotVerified' }
} satisfies Record<string, Message>

export const GENERAL_ERROR = {
  INTERNAL_SERVER_ERROR: { key: 'internalError' }
} satisfies Record<string, Message>
