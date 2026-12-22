import { ZodValidationPipe } from '@common'
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  // @if session
  Req,
  Res,
  // @end
  UseGuards
} from '@nestjs/common'
// @if session
import type { Request, Response } from 'express'
// @end

import { CurrentUser } from './auth.decorators'
// @if passport&password
import { AuthGuard, LocalAuthGuard } from './auth.guard'
// @else
import { AuthGuard } from './auth.guard'
// @end
import {
  // @if passkey
  AddPasskeyBody,
  addPasskeySchema,
  // @end
  // @if password
  ChangePasswordBody,
  changePasswordSchema,
  // @end
  // @if otp
  CodeLoginBody,
  codeLoginSchema,
  // @end
  // @if totp
  ConfirmTotpBody,
  confirmTotpSchema,
  // @end
  // @if password
  ForgotPasswordBody,
  forgotPasswordSchema,
  // @end
  // @if password&!passport
  LoginBody,
  loginSchema,
  // @end
  RegisterBody,
  registerSchema,
  // @if password
  ResetPasswordBody,
  resetPasswordSchema,
  // @end
  // @if otp
  SendLoginCodeBody,
  sendLoginCodeSchema,
  // @end
  SendVerificationBody,
  sendVerificationSchema,
  // @if social
  SocialLoginBody,
  socialLoginSchema,
  // @end
  // @if twofactor
  TwoFactorBody,
  twoFactorSchema,
  // @end
  // @if otp2|passkey
  TwoFactorTokenBody,
  twoFactorTokenSchema,
  // @end
  UpdateProfileBody,
  updateProfileSchema,
  VerifyBody,
  verifySchema
} from './auth.schema'
import { AuthService } from './auth.service'
import { AuthUser } from './auth.types'
// @if passport&password
import { getUser } from './contacts'
// @end
// @if tokens
import { refreshLogin } from './login'
// @end
// @if passkey
import { passkeySetupOptions, savePasskey } from './passkeys'
// @end
// @if tokens
import { RefreshBody, refreshSchema } from './refresh.schema'
// @end
import { RateLimitGuard } from './rate-limit.guard'
// @if session
import {
  clearedSessionCookie,
  readSessionToken,
  sessionCookie
} from './session-cookie'
// @end
// @if twofactor
import * as twoFactor from './two-factor'
// @end

// @if session
/** The session token goes into a cookie, never into the response body. */
function sendLogin(res: Response, message: string, login: object) {
  const { sessionToken, ...data } = login as { sessionToken?: string }
  if (sessionToken) res.setHeader('Set-Cookie', sessionCookie(sessionToken))
  return { message, data }
}

// @end
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // @if session
  @Post('register')
  @UseGuards(RateLimitGuard)
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Registered successfully', await this.authService.register(body))
  }

  // @else
  @Post('register')
  @UseGuards(RateLimitGuard)
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterBody
  ) {
    return {
      message: 'Registered successfully',
      data: await this.authService.register(body)
    }
  }

  // @end
  // @if password
  // @if passport
  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, LocalAuthGuard)
  async login(
    @CurrentUser() currentUser: AuthUser
  ) {
    const user = await getUser(currentUser.id)
    const data = await this.authService.startLogin(user)
    return { message: 'Logged in successfully', data }
  }

  // @else
  // @if session
  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Logged in successfully', await this.authService.login(body))
  }

  // @else
  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginBody
  ) {
    return {
      message: 'Logged in successfully',
      data: await this.authService.login(body)
    }
  }

  // @end
  // @end
  // @end
  // @if otp
  @Post('login/send-code')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  sendLoginCode(
    @Body(new ZodValidationPipe(sendLoginCodeSchema)) body: SendLoginCodeBody
  ) {
    this.authService.sendLoginCode(body.identifier)
    return { message: 'If the account exists, a code is on its way' }
  }

  // @end
  // @if otp
  // @if session
  @Post('login/code')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async loginWithCode(
    @Body(new ZodValidationPipe(codeLoginSchema)) body: CodeLoginBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Logged in successfully', await this.authService.loginWithCode(body))
  }

  // @else
  @Post('login/code')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async loginWithCode(
    @Body(new ZodValidationPipe(codeLoginSchema)) body: CodeLoginBody
  ) {
    return {
      message: 'Logged in successfully',
      data: await this.authService.loginWithCode(body)
    }
  }

  // @end
  // @end
  // @if google
  // @if session
  @Post('google')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async loginWithGoogle(
    @Body(new ZodValidationPipe(socialLoginSchema)) body: SocialLoginBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Logged in successfully', await this.authService.loginWithSocial('google', body))
  }

  // @else
  @Post('google')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async loginWithGoogle(
    @Body(new ZodValidationPipe(socialLoginSchema)) body: SocialLoginBody
  ) {
    return {
      message: 'Logged in successfully',
      data: await this.authService.loginWithSocial('google', body)
    }
  }

  // @end
  // @end
  // @if apple
  // @if session
  @Post('apple')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async loginWithApple(
    @Body(new ZodValidationPipe(socialLoginSchema)) body: SocialLoginBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Logged in successfully', await this.authService.loginWithSocial('apple', body))
  }

  // @else
  @Post('apple')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async loginWithApple(
    @Body(new ZodValidationPipe(socialLoginSchema)) body: SocialLoginBody
  ) {
    return {
      message: 'Logged in successfully',
      data: await this.authService.loginWithSocial('apple', body)
    }
  }

  // @end
  // @end
  // @if tokens
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Body(new ZodValidationPipe(refreshSchema)) body: RefreshBody
  ) {
    const data = await refreshLogin(body.refreshToken)
    return { message: 'Token refreshed successfully', data }
  }

  // @end
  @Post('send-verification')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async sendVerification(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(sendVerificationSchema)) body: SendVerificationBody
  ) {
    await this.authService.sendVerification(currentUser.id, body.channel)
    return { message: 'Code sent' }
  }

  @Post('verify')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async verify(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(verifySchema)) body: VerifyBody
  ) {
    const data = await this.authService.verify(currentUser.id, body)
    return { message: 'Verified successfully', data }
  }

  // @if password
  @Post('forgot-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordBody
  ) {
    this.authService.forgotPassword(body.identifier)
    return { message: 'If the account exists, a code is on its way' }
  }

  // @end
  // @if password
  @Post('reset-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordBody
  ) {
    await this.authService.resetPassword(body)
    return { message: 'Password reset successfully. Please log in.' }
  }

  // @end
  // @if password
  // @if session
  @Post('change-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async changePassword(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Password changed successfully', await this.authService.changePassword(currentUser.id, body))
  }

  // @else
  @Post('change-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async changePassword(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordBody
  ) {
    return {
      message: 'Password changed successfully',
      data: await this.authService.changePassword(currentUser.id, body)
    }
  }

  // @end
  // @end
  // @if twofactor
  @Get('2fa')
  @UseGuards(AuthGuard)
  async getTwoFactor(
    @CurrentUser() currentUser: AuthUser
  ) {
    const data = await twoFactor.getTwoFactorMethods(currentUser.id)
    return { message: 'Methods retrieved successfully', data }
  }

  // @end
  // @if otp2
  @Post('2fa/otp')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async enableOtp(
    @CurrentUser() currentUser: AuthUser
  ) {
    const data = await twoFactor.enableOtp(currentUser.id)
    return { message: 'Two-factor login is on', data }
  }

  // @end
  // @if totp
  @Post('2fa/totp')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async setUpTotp(
    @CurrentUser() currentUser: AuthUser
  ) {
    const data = await twoFactor.setUpTotp(currentUser.id)
    return { message: 'Scan the URL and confirm it with a code', data }
  }

  // @end
  // @if totp
  @Post('2fa/totp/confirm')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async confirmTotp(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(confirmTotpSchema)) body: ConfirmTotpBody
  ) {
    const data = await twoFactor.confirmTotp(currentUser.id, body.code)
    return { message: 'Two-factor login is on', data }
  }

  // @end
  // @if passkey
  @Post('2fa/passkeys/options')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, AuthGuard)
  async passkeyOptions(
    @CurrentUser() currentUser: AuthUser
  ) {
    const data = await passkeySetupOptions(currentUser.id)
    return { message: 'Pass this to startRegistration()', data }
  }

  // @end
  // @if passkey
  @Post('2fa/passkeys')
  @UseGuards(RateLimitGuard, AuthGuard)
  async addPasskey(
    @CurrentUser() currentUser: AuthUser,
    @Body(new ZodValidationPipe(addPasskeySchema)) body: AddPasskeyBody
  ) {
    const data = await twoFactor.addPasskey(currentUser.id, () => savePasskey(currentUser.id, body.passkey))
    return { message: 'Two-factor login is on', data }
  }

  // @end
  // @if otp2
  @Post('2fa/verify/send-code')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async sendTwoFactorCode(
    @Body(new ZodValidationPipe(twoFactorTokenSchema)) body: TwoFactorTokenBody
  ) {
    await twoFactor.sendTwoFactorCode(body.token)
    return { message: 'Code sent' }
  }

  // @end
  // @if passkey
  @Post('2fa/verify/passkey-options')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async twoFactorPasskeyOptions(
    @Body(new ZodValidationPipe(twoFactorTokenSchema)) body: TwoFactorTokenBody
  ) {
    const data = await twoFactor.twoFactorPasskeyOptions(body.token)
    return { message: 'Pass this to startAuthentication()', data }
  }

  // @end
  // @if twofactor
  // @if session
  @Post('2fa/verify')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async verifyTwoFactor(
    @Body(new ZodValidationPipe(twoFactorSchema)) body: TwoFactorBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Logged in successfully', await twoFactor.verifyTwoFactor(body))
  }

  // @else
  @Post('2fa/verify')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async verifyTwoFactor(
    @Body(new ZodValidationPipe(twoFactorSchema)) body: TwoFactorBody
  ) {
    return {
      message: 'Logged in successfully',
      data: await twoFactor.verifyTwoFactor(body)
    }
  }

  // @end
  // @end
  // @if twofactor
  // @if session
  @Post('2fa/disable')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async disableTwoFactor(
    @Body(new ZodValidationPipe(twoFactorSchema)) body: TwoFactorBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Two-factor login is off', await twoFactor.disableTwoFactor(body))
  }

  // @else
  @Post('2fa/disable')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async disableTwoFactor(
    @Body(new ZodValidationPipe(twoFactorSchema)) body: TwoFactorBody
  ) {
    return {
      message: 'Two-factor login is off',
      data: await twoFactor.disableTwoFactor(body)
    }
  }

  // @end
  // @end
  // @if twofactor
  // @if session
  @Post('2fa/recovery-codes')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async renewRecoveryCodes(
    @Body(new ZodValidationPipe(twoFactorSchema)) body: TwoFactorBody,
    @Res({ passthrough: true }) res: Response
  ) {
    return sendLogin(res, 'Store these codes in a safe place', await twoFactor.renewRecoveryCodes(body))
  }

  // @else
  @Post('2fa/recovery-codes')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  async renewRecoveryCodes(
    @Body(new ZodValidationPipe(twoFactorSchema)) body: TwoFactorBody
  ) {
    return {
      message: 'Store these codes in a safe place',
      data: await twoFactor.renewRecoveryCodes(body)
    }
  }

  // @end
  // @end
  // @if session
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    await this.authService.logout(readSessionToken(req.headers))
    res.setHeader('Set-Cookie', clearedSessionCookie())
  }

  // @else
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Body(new ZodValidationPipe(refreshSchema)) body: RefreshBody
  ) {
    await this.authService.logout(body.refreshToken)
  }

  // @end
  // @if session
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

  // @else
  @Post('logout-all')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logoutAll(
    @CurrentUser() currentUser: AuthUser
  ) {
    await this.authService.logoutAll(currentUser.id)
  }

  // @end
  @Get('me')
  @UseGuards(AuthGuard)
  async me(
    @CurrentUser() currentUser: AuthUser
  ) {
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
