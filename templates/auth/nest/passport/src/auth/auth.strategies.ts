import { env } from '@config'
import { Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { JwtPayload } from 'jsonwebtoken'
import { ExtractJwt, Strategy as PassportJwt } from 'passport-jwt'
// @if password
import { Strategy as PassportLocal } from 'passport-local'
// @end

import { ALGORITHM, userFromPayload } from './access-token'
// @if password
import { AuthService } from './auth.service'
import { AuthUser, StoredUser } from './auth.types'
// @else
import { AuthUser } from './auth.types'
// @end

// @if password
@Injectable()
export class LocalStrategy extends PassportStrategy(PassportLocal) {
  constructor(private readonly authService: AuthService) {
    super({ usernameField: 'identifier' })
  }

  validate(identifier: string, password: string): Promise<StoredUser> {
    return this.authService.checkCredentials({ identifier, password })
  }
}

// @end
@Injectable()
export class JwtStrategy extends PassportStrategy(PassportJwt) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: env.JWT_SECRET,
      algorithms: [ALGORITHM]
    })
  }

  validate(payload: JwtPayload): AuthUser {
    return userFromPayload(payload)
  }
}
