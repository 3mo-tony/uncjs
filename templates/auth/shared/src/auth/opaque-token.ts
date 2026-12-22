import { createHash, randomBytes } from 'node:crypto'

import { authStore } from './auth.store'

const MINUTE = 60 * 1000

/** Only hashes are stored, so a leaked database does not expose usable tokens. */
function hashToken(type: string, token: string): string {
  return createHash('sha256').update(`${type}:${token}`).digest('hex')
}

export async function createToken(
  type: string,
  userId: string,
  minutes: number,
  token = randomBytes(32).toString('base64url')
): Promise<string> {
  await authStore.createToken(type, hashToken(type, token), {
    userId,
    expiresAt: new Date(Date.now() + minutes * MINUTE)
  })
  return token
}

/** Returns the user id, or null if the token is unknown or expired. */
export async function readToken(
  type: string,
  token: string
): Promise<string | null> {
  const stored = await authStore.findToken(type, hashToken(type, token))
  return stored && stored.expiresAt > new Date() ? stored.userId : null
}

/** Like readToken, but the token stops working afterwards. */
export async function useToken(
  type: string,
  token: string
): Promise<string | null> {
  const stored = await authStore.takeToken(type, hashToken(type, token))
  return stored && stored.expiresAt > new Date() ? stored.userId : null
}
