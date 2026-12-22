import { RequestHandler } from 'express'

import { AuthUser } from './auth.types'
import { authenticate } from './authenticate'
import { checkRole, checkVerified } from './permissions'
import { limitRequests } from './rate-limit'

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  req.user = await authenticate(req.headers)
  next()
}

/** Use after requireAuth. */
export function requireRole(...roles: string[]): RequestHandler {
  return (req, _res, next) => {
    checkRole(req.user, roles)
    next()
  }
}

/** Use after requireAuth. */
export const requireVerified: RequestHandler = (req, _res, next) => {
  checkVerified(req.user)
  next()
}

/** Limits how often one address can call a route. */
export const limitByIp: RequestHandler = async (req, _res, next) => {
  await limitRequests(req.ip)
  next()
}
