import { IncomingHttpHeaders } from 'node:http'

import { MESSAGES } from '@constants'

import { AppError } from '@utils'

import { authStore, toProfile } from './auth.store'
import { AuthUser } from './auth.types'
import { readToken } from './opaque-token'
import { readSessionToken } from './session-cookie'

/** Reads the session cookie and loads its user. */
export async function authenticate(
  headers: IncomingHttpHeaders
): Promise<AuthUser> {
  const token = readSessionToken(headers)
  const userId = token && (await readToken('login', token))
  const user = userId && (await authStore.findUser('id', userId))
  if (!user) throw new AppError(MESSAGES.AUTH.LOGIN_REQUIRED, 401)
  return toProfile(user)
}
