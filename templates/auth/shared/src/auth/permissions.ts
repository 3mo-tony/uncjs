import { MESSAGES } from '@constants'

import { AppError } from '@utils'

import { AuthUser } from './auth.types'

export function checkRole(user: AuthUser | undefined, roles: string[]): void {
  if (!user || !roles.includes(user.role)) {
    throw new AppError(MESSAGES.AUTH.FORBIDDEN, 403)
  }
}

export function checkVerified(user: AuthUser | undefined): void {
  if (!user?.verified) {
    throw new AppError(MESSAGES.AUTH.NOT_VERIFIED, 403)
  }
}
