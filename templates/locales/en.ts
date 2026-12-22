export const messages = {
  notFound: '{name} not found',
  alreadyExists: '{name} already exists',
  duplicate: 'This value is already in use: {name}',
  invalid: '{name} is invalid',
  invalidInput: 'Some of the information sent is invalid',
  invalidReference: 'It refers to a record that does not exist, or other records still depend on it',
  malformedRequest: 'The request could not be read',
  routeNotFound: 'This address does not exist',
  payloadTooLarge: 'The request is too large',
  unsupportedMediaType: 'This content type is not supported',
  tooManyNestedFields: 'Too many nested fields',
  tooManyRequests: 'Too many attempts. Please try again later.',
  internalError: 'Something went wrong. Please try again later.',
  loginRequired: 'Please log in',
  wrongCredentials: 'Wrong login details',
  invalidToken: 'Your login is no longer valid. Please log in again.',
  expiredToken: 'Your login has expired. Please log in again.',
  invalidCode: 'This code is wrong or has expired',
  forbidden: 'You are not allowed to do this',
  notVerified: 'Please verify your email or phone number first'
}

export type MessageKey = keyof typeof messages

/** Optional display names for your models, used in place of {name}. */
export const names: Record<string, string> = {}
