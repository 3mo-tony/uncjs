import { Module } from '@nestjs/common'

import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
// @if password
import { JwtStrategy, LocalStrategy } from './auth.strategies'
// @else
import { JwtStrategy } from './auth.strategies'
// @end

@Module({
  controllers: [AuthController],
  // Add more strategies here (GitHub, Facebook, ...).
  // @if password
  providers: [AuthService, JwtStrategy, LocalStrategy],
  // @else
  providers: [AuthService, JwtStrategy],
  // @end
  exports: [AuthService]
})
export class AuthModule {}
