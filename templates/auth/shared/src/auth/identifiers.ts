import { z } from 'zod'

// @if email
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254))
// @end
// @if phone
/** International format, such as +201001234567. Spaces and dashes are removed. */
export const phoneSchema = z
  .string()
  .max(30)
  .transform((value) => value.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/))
// @end
// @if username
// Has no @ and no +, so it is never mistaken for an email or phone number.
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.string().regex(/^[a-z0-9_.]{3,30}$/))
// @end

export const identifierSchema = z.union([
  // @if email
  emailSchema,
  // @end
  // @if phone
  phoneSchema,
  // @end
  // @if username
  usernameSchema
  // @end
])

/** Where codes can be sent, in order of preference. */
export const CHANNELS = [
  // @if phone
  'phone',
  // @end
  // @if email
  'email'
  // @end
] as const
export type Channel = (typeof CHANNELS)[number]

// @if username
export function identifierKind(identifier: string): Channel | 'username' {
  // @if email
  if (identifier.includes('@')) return 'email'
  // @end
  // @if phone
  if (identifier.startsWith('+')) return 'phone'
  // @end
  return 'username'
}
// @else
// @if both
export function identifierKind(identifier: string): Channel {
  return identifier.includes('@') ? 'email' : 'phone'
}
// @else
export const identifierKind = (_identifier: string): Channel => CHANNELS[0]
// @end
// @end
