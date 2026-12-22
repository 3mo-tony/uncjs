import { MESSAGES } from '@constants'
import { RequestHandler } from 'express'

import { AppError } from '@utils'

import { AuthUser } from './auth.types'
import passport from './passport'
import { checkRole, checkVerifiedEmail } from './permissions'
import { limitRequests } from './rate-limit'

declare global {
  namespace Express {
    interface User extends AuthUser {}
  }
}

/** Runs a Passport strategy and reports failures through the global error handler. */
export function authenticateWith(strategy: string): RequestHandler {
  return (req, res, next) => {
    passport.authenticate(
      strategy,
      { session: false },
      (err: unknown, user: Express.User | false) => {
        if (err) return next(err)
        if (!user) return next(new AppError(MESSAGES.AUTH.LOGIN_REQUIRED, 401))
        req.user = user
        next()
      }
    )(req, res, next)
  }
}

export const requireAuth = authenticateWith('jwt')

/** Use after requireAuth. */
export function requireRole(...roles: string[]): RequestHandler {
  return (req, _res, next) => {
    checkRole(req.user, roles)
    next()
  }
}

/** Use after requireAuth. */
export const requireVerifiedEmail: RequestHandler = (req, _res, next) => {
  checkVerifiedEmail(req.user)
  next()
}

/** Limits how often one address can call a route. */
export const limitByIp: RequestHandler = async (req, _res, next) => {
  await limitRequests(req.ip)
  next()
}
