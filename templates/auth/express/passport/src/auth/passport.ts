import { env } from '@config'
import passport from 'passport'
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
import { Strategy as LocalStrategy } from 'passport-local'

import { ALGORITHM, userFromPayload } from './access-token'
import { authService } from './auth.service'

passport.use(
  new LocalStrategy({ usernameField: 'email' }, (email, password, done) => {
    authService
      .checkCredentials({ email, password })
      .then((user) => done(null, user), done)
  })
)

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

// Add more strategies here (Google, GitHub, ...) and use them with authenticateWith().

export default passport
