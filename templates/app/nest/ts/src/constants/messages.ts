export function notFound(name: string) {
  return `${name} not found`
}

export function alreadyExists(name: string) {
  return `${name} already exists`
}

export const SECURITY = {
  TOO_MANY_NESTED_FIELDS: 'Too many nested fields'
} as const
