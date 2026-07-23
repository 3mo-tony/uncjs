export function notFound(name: string) {
  return `${name} not found`
}

export function alreadyExists(name: string) {
  return `${name} already exists`
}

export function invalid(name: string) {
  return `${name} is invalid`
}

export const SECURITY = {
  TOO_MANY_NESTED_FIELDS: 'Denied, too many nested fields for the population'
}

export const AUTH = {
  EXPIRED_TOKEN: 'Your token has expired!',
  BAD_TOKEN: 'Invalid token, please login again',
  NO_TOKEN_PROVIDED: 'No token provided'
}

export const GENERAL_ERROR = {
  INTERNAL_SERVER_ERROR: 'Something went wrong. Please try again later.'
}
