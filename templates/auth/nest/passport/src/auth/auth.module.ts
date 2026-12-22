import { Module } from '@nestjs/common'

import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { JwtStrategy, LocalStrategy } from './auth.strategies'

@Module({
  controllers: [AuthController],
  // Add more strategies here (Google, GitHub, ...).
  providers: [AuthService, JwtStrategy, LocalStrategy],
  exports: [AuthService]
})
export class AuthModule {}
