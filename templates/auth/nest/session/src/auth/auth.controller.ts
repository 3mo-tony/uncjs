import { ZodValidationPipe } from '@common'
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UseGuards
} from '@nestjs/common'
import type { Request, Response } from 'express'

import { CurrentUser } from './auth.decorators'
import { AuthGuard } from './auth.guard'
import {
  ChangePasswordBody,
  changePasswordSchema,
  ForgotPasswordBody,
  forgotPasswordSchema,
  LoginBody,
  loginSchema,
  RegisterBody,
  registerSchema,
  ResetPasswordBody,
  resetPasswordSchema,
  UpdateProfileBody,
  updateProfileSchema,
  VerifyEmailBody,
  verifyEmailSchema
} from './auth.schema'
import { AuthService } from './auth.service'
import { AuthUser } from './auth.types'
import { RateLimitGuard } from './rate-limit.guard'
import {
  clearedSessionCookie,
  readSessionToken,
  sessionCookie
} from './session-cookie'

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(RateLimitGuard)
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterBody,
    @Res({ passthrough: true }) res: Response
  ) {
    const { user, sessionToken } = await this.authService.register(body)
    res.setHeader('Set-Cookie', sessionCookie(sessionToken))
    return { message: 'Registered successfully', data: { user } }
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginBody,
    @Res({ passthrough: true }) res: Response
  ) {
    const { user, sessionToken } = await this.authService.login(body)
    res.setHeader('Set-Cookie', sessionCookie(sessionToken))
    return { message: 'Logged in successfully', data: { user } }
  }

  @Post('verify-email')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: VerifyEmailBody
  ) {
    await this.authService.verifyEmail(body.token)
    return { message: 'Email verified successfully' }
  }

  @Post('resend-verification')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async resendVerification(
    @CurrentUser() currentUser: AuthUser
  ) {
    await this.authService.resendVerification(currentUser.id)
    return { message: 'Verification email sent' }
  }

  @Post('forgot-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordBody
  ) {
    this.authService.forgotPassword(body.email)
    return { message: 'If the account exists, an email is on its way' }
  }

  @Post('reset-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordBody
  ) {
    await this.authService.resetPassword(body)
    return { message: 'Password reset successfully. Please log in.' }
  }

  @Post('change-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async changePassword(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordBody,
    @Res({ passthrough: true }) res: Response
  ) {
    const { user, sessionToken } = await this.authService.changePassword(currentUser.id, body)
    res.setHeader('Set-Cookie', sessionCookie(sessionToken))
    return { message: 'Password changed successfully', data: { user } }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    await this.authService.logout(readSessionToken(req.headers))
    res.setHeader('Set-Cookie', clearedSessionCookie())
  }

  @Post('logout-all')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logoutAll(
    @CurrentUser() currentUser: AuthUser,
    @Res({ passthrough: true }) res: Response
  ) {
    await this.authService.logoutAll(currentUser.id)
    res.setHeader('Set-Cookie', clearedSessionCookie())
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async me(@CurrentUser() currentUser: AuthUser) {
    const data = await this.authService.getProfile(currentUser.id)
    return { message: 'User retrieved successfully', data }
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  async updateMe(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileBody
  ) {
    const data = await this.authService.updateProfile(currentUser.id, body)
    return { message: 'Profile updated successfully', data }
  }
}
