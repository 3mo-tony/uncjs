import { FastifyRequest } from 'fastify'

import { AuthUser } from './auth.types'
import { authenticate } from './authenticate'
import { checkRole, checkVerifiedEmail } from './permissions'
import { limitRequests } from './rate-limit'

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser
  }
}

// Use these as onRequest hooks, so they run before the body is read.

export async function requireAuth(req: FastifyRequest): Promise<void> {
  req.user = await authenticate(req.headers)
}

/** Use after requireAuth. */
export function requireRole(...roles: string[]) {
  return async (req: FastifyRequest): Promise<void> =>
    checkRole(req.user, roles)
}

/** Use after requireAuth. */
export async function requireVerifiedEmail(req: FastifyRequest): Promise<void> {
  checkVerifiedEmail(req.user)
}

/** Limits how often one address can call a route. */
export async function limitByIp(req: FastifyRequest): Promise<void> {
  await limitRequests(req.ip)
}
