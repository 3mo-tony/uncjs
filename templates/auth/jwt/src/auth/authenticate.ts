import { IncomingHttpHeaders } from 'node:http'

import { MESSAGES } from '@constants'

import { AppError } from '@utils'

import { verifyAccessToken } from './access-token'
import { AuthUser } from './auth.types'

/** Reads "Authorization: Bearer <access token>". */
export async function authenticate(
  headers: IncomingHttpHeaders
): Promise<AuthUser> {
  const [scheme, token] = (headers.authorization ?? '').split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw new AppError(MESSAGES.AUTH.LOGIN_REQUIRED, 401)
  }
  return verifyAccessToken(token)
}
