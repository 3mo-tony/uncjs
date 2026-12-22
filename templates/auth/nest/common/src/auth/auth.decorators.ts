import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'

import { AuthUser } from './auth.types'
import { checkRole, checkVerifiedEmail } from './permissions'

const ROLES_KEY = 'roles'
const VERIFIED_KEY = 'verifiedEmail'

/** Limits a route or controller to these roles. Needs @UseGuards(AuthGuard). */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles)

/** Only lets in users who verified their email. Needs @UseGuards(AuthGuard). */
export const VerifiedEmail = () => SetMetadata(VERIFIED_KEY, true)

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser =>
    context.switchToHttp().getRequest().user
)

/** Applies @Roles and @VerifiedEmail to the logged-in user. */
export function checkDecorators(
  reflector: Reflector,
  context: ExecutionContext,
  user: AuthUser
): void {
  const targets = [context.getHandler(), context.getClass()]
  const roles = reflector.getAllAndOverride<string[]>(ROLES_KEY, targets)
  if (roles) checkRole(user, roles)
  if (reflector.getAllAndOverride<boolean>(VERIFIED_KEY, targets)) {
    checkVerifiedEmail(user)
  }
}
