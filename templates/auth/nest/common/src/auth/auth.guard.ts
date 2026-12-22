import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'

import { checkDecorators } from './auth.decorators'
import { authenticate } from './authenticate'

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    request.user = await authenticate(request.headers)
    checkDecorators(this.reflector, context, request.user)
    return true
  }
}
