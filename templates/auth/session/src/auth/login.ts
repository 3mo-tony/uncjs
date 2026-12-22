import { env } from '@config'

import { toProfile } from './auth.store'
import { StoredUser } from './auth.types'
import { createToken } from './opaque-token'

/** The session token goes into a cookie, never into the response body. */
export async function createLogin(user: StoredUser) {
  return {
    user: toProfile(user),
    sessionToken: await createToken('login', user.id, env.LOGIN_DAYS * 24 * 60)
  }
}
