import { env } from '@config'
import jwt from 'jsonwebtoken'

import { AuthUser } from './auth.types'

export const ALGORITHM = 'HS256'

if (env.JWT_SECRET.length < 32) {
  throw new Error('Set JWT_SECRET to a random value of at least 32 characters')
}

export function signAccessToken(user: AuthUser): string {
  const { id, email, role, emailVerified } = user
  return jwt.sign({ email, role, emailVerified }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: id,
    expiresIn: env.ACCESS_TOKEN_MINUTES * 60
  })
}

export function userFromPayload(payload: jwt.JwtPayload): AuthUser {
  const { sub, email, role, emailVerified } = payload
  return { id: sub!, email, role, emailVerified }
}

/** Throws JsonWebTokenError or TokenExpiredError, which become a 401. */
export function verifyAccessToken(token: string): AuthUser {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] })
  return userFromPayload(payload as jwt.JwtPayload)
}
