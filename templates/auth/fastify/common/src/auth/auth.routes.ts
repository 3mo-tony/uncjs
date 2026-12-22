import { validateMiddleware } from '@middlewares'
import { FastifyInstance, FastifyReply } from 'fastify'

import { limitByIp, requireAuth } from './auth.guard'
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
  // @if password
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
import { authService } from './auth.service'
// @if tokens
import { refreshLogin } from './login'
// @end
// @if passkey
import { passkeySetupOptions, savePasskey } from './passkeys'
// @end
// @if tokens
import { RefreshBody, refreshSchema } from './refresh.schema'
// @end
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

function sendLogin(reply: FastifyReply, message: string, login: object) {
  // @if session
  // The session token goes into a cookie, never into the response body.
  const { sessionToken, ...data } = login as { sessionToken?: string }
  if (sessionToken) reply.header('Set-Cookie', sessionCookie(sessionToken))
  return reply.send({ message, data })
  // @else
  return reply.send({ message, data: login })
  // @end
}

export default async function authRoutes(app: FastifyInstance) {
  app.post<{ Body: RegisterBody }>(
    '/register',
    { onRequest: limitByIp, preHandler: validateMiddleware(registerSchema) },
    async (req, reply) => {
      const login = await authService.register(req.body)
      return sendLogin(reply.status(201), 'Registered successfully', login)
    }
  )

// @if password
  app.post<{ Body: LoginBody }>(
    '/login',
    { onRequest: limitByIp, preHandler: validateMiddleware(loginSchema) },
    async (req, reply) => {
      const login = await authService.login(req.body)
      return sendLogin(reply, 'Logged in successfully', login)
    }
  )

// @end
// @if otp
  app.post<{ Body: SendLoginCodeBody }>(
    '/login/send-code',
    { onRequest: limitByIp, preHandler: validateMiddleware(sendLoginCodeSchema) },
    async (req) => {
      authService.sendLoginCode(req.body.identifier)
      return { message: 'If the account exists, a code is on its way' }
    }
  )

// @end
// @if otp
  app.post<{ Body: CodeLoginBody }>(
    '/login/code',
    { onRequest: limitByIp, preHandler: validateMiddleware(codeLoginSchema) },
    async (req, reply) => {
      const login = await authService.loginWithCode(req.body)
      return sendLogin(reply, 'Logged in successfully', login)
    }
  )

// @end
// @if google
  app.post<{ Body: SocialLoginBody }>(
    '/google',
    { onRequest: limitByIp, preHandler: validateMiddleware(socialLoginSchema) },
    async (req, reply) => {
      const login = await authService.loginWithSocial('google', req.body)
      return sendLogin(reply, 'Logged in successfully', login)
    }
  )

// @end
// @if apple
  app.post<{ Body: SocialLoginBody }>(
    '/apple',
    { onRequest: limitByIp, preHandler: validateMiddleware(socialLoginSchema) },
    async (req, reply) => {
      const login = await authService.loginWithSocial('apple', req.body)
      return sendLogin(reply, 'Logged in successfully', login)
    }
  )

// @end
// @if tokens
  app.post<{ Body: RefreshBody }>(
    '/refresh',
    { preHandler: validateMiddleware(refreshSchema) },
    async (req) => {
      const data = await refreshLogin(req.body.refreshToken)
      return { message: 'Token refreshed successfully', data }
    }
  )

// @end
  app.post<{ Body: SendVerificationBody }>(
    '/send-verification',
    { onRequest: [limitByIp, requireAuth], preHandler: validateMiddleware(sendVerificationSchema) },
    async (req) => {
      await authService.sendVerification(req.user!.id, req.body.channel)
      return { message: 'Code sent' }
    }
  )

  app.post<{ Body: VerifyBody }>(
    '/verify',
    { onRequest: [limitByIp, requireAuth], preHandler: validateMiddleware(verifySchema) },
    async (req) => {
      const data = await authService.verify(req.user!.id, req.body)
      return { message: 'Verified successfully', data }
    }
  )

// @if password
  app.post<{ Body: ForgotPasswordBody }>(
    '/forgot-password',
    { onRequest: limitByIp, preHandler: validateMiddleware(forgotPasswordSchema) },
    async (req) => {
      authService.forgotPassword(req.body.identifier)
      return { message: 'If the account exists, a code is on its way' }
    }
  )

// @end
// @if password
  app.post<{ Body: ResetPasswordBody }>(
    '/reset-password',
    { onRequest: limitByIp, preHandler: validateMiddleware(resetPasswordSchema) },
    async (req) => {
      await authService.resetPassword(req.body)
      return { message: 'Password reset successfully. Please log in.' }
    }
  )

// @end
// @if password
  app.post<{ Body: ChangePasswordBody }>(
    '/change-password',
    { onRequest: [limitByIp, requireAuth], preHandler: validateMiddleware(changePasswordSchema) },
    async (req, reply) => {
      const login = await authService.changePassword(req.user!.id, req.body)
      return sendLogin(reply, 'Password changed successfully', login)
    }
  )

// @end
// @if twofactor
  app.get(
    '/2fa',
    { onRequest: requireAuth },
    async (req) => {
      const data = await twoFactor.getTwoFactorMethods(req.user!.id)
      return { message: 'Methods retrieved successfully', data }
    }
  )

// @end
// @if otp2
  app.post(
    '/2fa/otp',
    { onRequest: [limitByIp, requireAuth] },
    async (req) => {
      const data = await twoFactor.enableOtp(req.user!.id)
      return { message: 'Two-factor login is on', data }
    }
  )

// @end
// @if totp
  app.post(
    '/2fa/totp',
    { onRequest: [limitByIp, requireAuth] },
    async (req) => {
      const data = await twoFactor.setUpTotp(req.user!.id)
      return { message: 'Scan the URL and confirm it with a code', data }
    }
  )

// @end
// @if totp
  app.post<{ Body: ConfirmTotpBody }>(
    '/2fa/totp/confirm',
    { onRequest: [limitByIp, requireAuth], preHandler: validateMiddleware(confirmTotpSchema) },
    async (req) => {
      const data = await twoFactor.confirmTotp(req.user!.id, req.body.code)
      return { message: 'Two-factor login is on', data }
    }
  )

// @end
// @if passkey
  app.post(
    '/2fa/passkeys/options',
    { onRequest: [limitByIp, requireAuth] },
    async (req) => {
      const data = await passkeySetupOptions(req.user!.id)
      return { message: 'Pass this to startRegistration()', data }
    }
  )

// @end
// @if passkey
  app.post<{ Body: AddPasskeyBody }>(
    '/2fa/passkeys',
    { onRequest: [limitByIp, requireAuth], preHandler: validateMiddleware(addPasskeySchema) },
    async (req, reply) => {
      const data = await twoFactor.addPasskey(req.user!.id, () => savePasskey(req.user!.id, req.body.passkey))
      return reply.status(201).send({ message: 'Two-factor login is on', data })
    }
  )

// @end
// @if otp2
  app.post<{ Body: TwoFactorTokenBody }>(
    '/2fa/verify/send-code',
    { onRequest: limitByIp, preHandler: validateMiddleware(twoFactorTokenSchema) },
    async (req) => {
      await twoFactor.sendTwoFactorCode(req.body.token)
      return { message: 'Code sent' }
    }
  )

// @end
// @if passkey
  app.post<{ Body: TwoFactorTokenBody }>(
    '/2fa/verify/passkey-options',
    { onRequest: limitByIp, preHandler: validateMiddleware(twoFactorTokenSchema) },
    async (req) => {
      const data = await twoFactor.twoFactorPasskeyOptions(req.body.token)
      return { message: 'Pass this to startAuthentication()', data }
    }
  )

// @end
// @if twofactor
  app.post<{ Body: TwoFactorBody }>(
    '/2fa/verify',
    { onRequest: limitByIp, preHandler: validateMiddleware(twoFactorSchema) },
    async (req, reply) => {
      const login = await twoFactor.verifyTwoFactor(req.body)
      return sendLogin(reply, 'Logged in successfully', login)
    }
  )

// @end
// @if twofactor
  app.post<{ Body: TwoFactorBody }>(
    '/2fa/disable',
    { onRequest: limitByIp, preHandler: validateMiddleware(twoFactorSchema) },
    async (req, reply) => {
      const login = await twoFactor.disableTwoFactor(req.body)
      return sendLogin(reply, 'Two-factor login is off', login)
    }
  )

// @end
// @if twofactor
  app.post<{ Body: TwoFactorBody }>(
    '/2fa/recovery-codes',
    { onRequest: limitByIp, preHandler: validateMiddleware(twoFactorSchema) },
    async (req, reply) => {
      const login = await twoFactor.renewRecoveryCodes(req.body)
      return sendLogin(reply, 'Store these codes in a safe place', login)
    }
  )

// @end
// @if session
  app.post(
    '/logout',
    async (req, reply) => {
      await authService.logout(readSessionToken(req.headers))
      return reply
        .header('Set-Cookie', clearedSessionCookie())
        .status(204)
        .send()
    }
  )

// @else
  app.post<{ Body: RefreshBody }>(
    '/logout',
    { preHandler: validateMiddleware(refreshSchema) },
    async (req, reply) => {
      await authService.logout(req.body.refreshToken)
      return reply.status(204).send()
    }
  )

// @end
  app.post(
    '/logout-all',
    { onRequest: requireAuth },
    async (req, reply) => {
      await authService.logoutAll(req.user!.id)
      // @if session
      reply.header('Set-Cookie', clearedSessionCookie())
      // @end
      return reply.status(204).send()
    }
  )

  app.get(
    '/me',
    { onRequest: requireAuth },
    async (req) => {
      const data = await authService.getProfile(req.user!.id)
      return { message: 'User retrieved successfully', data }
    }
  )

  app.patch<{ Body: UpdateProfileBody }>(
    '/me',
    { onRequest: requireAuth, preHandler: validateMiddleware(updateProfileSchema) },
    async (req) => {
      const data = await authService.updateProfile(req.user!.id, req.body)
      return { message: 'Profile updated successfully', data }
    }
  )
}
