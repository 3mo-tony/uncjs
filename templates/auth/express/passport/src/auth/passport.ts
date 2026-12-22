import { env } from '@config'
import passport from 'passport'
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
// @if password
import { Strategy as LocalStrategy } from 'passport-local'
// @end

import { ALGORITHM, userFromPayload } from './access-token'
// @if password
import { authService } from './auth.service'
// @end

// @if password
passport.use(
  new LocalStrategy(
    { usernameField: 'identifier' },
    (identifier, password, done) => {
      authService
        .checkCredentials({ identifier, password })
        .then((user) => done(null, user), done)
    }
  )
)

// @end
passport.use(
  new JwtStrategy(
    {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: env.JWT_SECRET,
      algorithms: [ALGORITHM]
    },
    (payload, done) => done(null, userFromPayload(payload))
  )
)

// Add more strategies here (GitHub, Facebook, ...) and use them with authenticateWith().

export default passport
