import { IncomingHttpHeaders } from 'node:http'

import { env } from '@config'

const NAME = 'session'
// SameSite=Lax keeps other sites from sending the cookie with POST, PATCH or DELETE.
const ATTRIBUTES = `Path=/; HttpOnly; SameSite=Lax${
  process.env.NODE_ENV === 'production' ? '; Secure' : ''
}`

export function readSessionToken(
  headers: IncomingHttpHeaders
): string | undefined {
  return headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${NAME}=`))
    ?.slice(NAME.length + 1)
}

export function sessionCookie(token: string): string {
  return `${NAME}=${token}; Max-Age=${env.LOGIN_DAYS * 24 * 60 * 60}; ${ATTRIBUTES}`
}

export function clearedSessionCookie(): string {
  return `${NAME}=; Max-Age=0; ${ATTRIBUTES}`
}
