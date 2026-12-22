import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'

import { limitRequests } from './rate-limit'

/** Limits how often one address can call a route. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    await limitRequests(context.switchToHttp().getRequest().ip)
    return true
  }
}
