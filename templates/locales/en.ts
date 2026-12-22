export const messages = {
  notFound: '{name} not found',
  alreadyExists: '{name} already exists',
  duplicate: 'This value is already in use: {name}',
  invalid: '{name} is invalid',
  invalidInput: 'Some of the information sent is invalid',
  invalidReference: 'It refers to a record that does not exist',
  malformedRequest: 'The request could not be read',
  routeNotFound: 'This address does not exist',
  payloadTooLarge: 'The request is too large',
  unsupportedMediaType: 'This content type is not supported',
  tooManyNestedFields: 'Too many nested fields',
  tooManyRequests: 'Too many attempts. Please try again later.',
  internalError: 'Something went wrong. Please try again later.',
  loginRequired: 'Please log in',
  wrongCredentials: 'Wrong email or password',
  invalidToken: 'Your login is no longer valid. Please log in again.',
  expiredToken: 'Your login has expired. Please log in again.',
  invalidLink: 'This link is invalid or has expired',
  forbidden: 'You are not allowed to do this',
  emailNotVerified: 'Please verify your email address first'
}

export type MessageKey = keyof typeof messages

/** Optional display names for your models, used in place of {name}. */
export const names: Record<string, string> = {}
