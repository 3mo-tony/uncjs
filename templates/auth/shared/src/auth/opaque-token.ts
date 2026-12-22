import { createHash, randomBytes } from 'node:crypto'

import { authStore } from './auth.store'
import { TokenType } from './auth.types'

const MINUTE = 60 * 1000

/** Only hashes are stored, so a leaked database does not expose usable tokens. */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function createToken(
  type: TokenType,
  userId: string,
  minutes: number
): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await authStore.createToken(type, hashToken(token), {
    userId,
    expiresAt: new Date(Date.now() + minutes * MINUTE)
  })
  return token
}

/** Returns the user id, or null if the token is unknown or expired. */
export async function readToken(
  type: TokenType,
  token: string
): Promise<string | null> {
  const stored = await authStore.findToken(type, hashToken(token))
  return stored && stored.expiresAt > new Date() ? stored.userId : null
}

/** Like readToken, but the token stops working afterwards. */
export async function useToken(
  type: TokenType,
  token: string
): Promise<string | null> {
  const stored = await authStore.takeToken(type, hashToken(token))
  return stored && stored.expiresAt > new Date() ? stored.userId : null
}
