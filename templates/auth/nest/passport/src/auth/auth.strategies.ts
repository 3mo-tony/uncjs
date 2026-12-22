import { env } from '@config'
import { Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { JwtPayload } from 'jsonwebtoken'
import { ExtractJwt, Strategy as PassportJwt } from 'passport-jwt'
import { Strategy as PassportLocal } from 'passport-local'

import { ALGORITHM, userFromPayload } from './access-token'
import { AuthService } from './auth.service'
import { AuthUser, UserProfile } from './auth.types'

@Injectable()
export class LocalStrategy extends PassportStrategy(PassportLocal) {
  constructor(private readonly authService: AuthService) {
    super({ usernameField: 'email' })
  }

  validate(email: string, password: string): Promise<UserProfile> {
    return this.authService.checkCredentials({ email, password })
  }
}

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
