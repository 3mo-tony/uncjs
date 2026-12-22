import { env } from '@config'
import { MESSAGES } from '@constants'

import { AppError } from '@utils'

import { signAccessToken } from './access-token'
import { authStore, toProfile } from './auth.store'
import { StoredUser } from './auth.types'
import { createToken, useToken } from './opaque-token'

/** What the client gets after logging in. */
export async function createLogin(user: StoredUser) {
  return {
    user: toProfile(user),
    accessToken: signAccessToken(user),
    refreshToken: await createToken('login', user.id, env.LOGIN_DAYS * 24 * 60)
  }
}

/** Each refresh token works once: it is replaced by a new one here. */
export async function refreshLogin(refreshToken: string) {
  const userId = await useToken('login', refreshToken)
  const user = userId && (await authStore.findUser('id', userId))
  if (!user) throw new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)
  return createLogin(user)
}
