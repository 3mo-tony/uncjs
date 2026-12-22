import { MESSAGES } from '@constants'
import { ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AuthGuard as PassportGuard } from '@nestjs/passport'

// @if password
import { AppError, validateBody } from '@utils'
// @else
import { AppError } from '@utils'
// @end

import { checkDecorators } from './auth.decorators'
// @if password
import { loginSchema } from './auth.schema'
// @end

function getUser<T>(err: unknown, user: T | false | undefined): T {
  if (err) throw err
  if (!user) throw new AppError(MESSAGES.AUTH.LOGIN_REQUIRED, 401)
  return user
}

// @if password
@Injectable()
export class LocalAuthGuard extends PassportGuard('local') {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    // Guards run before pipes. Without this, Passport also reads the query string.
    const request = context.switchToHttp().getRequest()
    request.body = validateBody(loginSchema, request.body)
    return (await super.canActivate(context)) as boolean
  }

  override handleRequest<T>(err: unknown, user: T | false | undefined): T {
    return getUser(err, user)
  }
}

// @end
@Injectable()
export class AuthGuard extends PassportGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super()
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context)
    const { user } = context.switchToHttp().getRequest()
    checkDecorators(this.reflector, context, user)
    return true
  }

  override handleRequest<T>(err: unknown, user: T | false | undefined): T {
    return getUser(err, user)
  }
}
