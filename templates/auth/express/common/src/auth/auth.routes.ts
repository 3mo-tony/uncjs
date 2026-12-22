import { validateMiddleware } from '@middlewares'
import { Response, Router } from 'express'

// @if passport&password
import { authenticateWith, limitByIp, requireAuth } from './auth.guard'
// @else
import { limitByIp, requireAuth } from './auth.guard'
// @end
import {
  // @if passkey
  addPasskeySchema,
  // @end
  // @if password
  changePasswordSchema,
  // @end
  // @if otp
  codeLoginSchema,
  // @end
  // @if totp
  confirmTotpSchema,
  // @end
  // @if password
  forgotPasswordSchema,
  // @end
  // @if password
  loginSchema,
  // @end
  registerSchema,
  // @if password
  resetPasswordSchema,
  // @end
  // @if otp
  sendLoginCodeSchema,
  // @end
  sendVerificationSchema,
  // @if social
  socialLoginSchema,
  // @end
  // @if twofactor
  twoFactorSchema,
  // @end
  // @if otp2|passkey
  twoFactorTokenSchema,
  // @end
  updateProfileSchema,
  verifySchema
} from './auth.schema'
import { authService } from './auth.service'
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
import { refreshSchema } from './refresh.schema'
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

const router = Router()

function sendLogin(res: Response, message: string, login: object) {
  // @if session
  // The session token goes into a cookie, never into the response body.
  const { sessionToken, ...data } = login as { sessionToken?: string }
  if (sessionToken) res.setHeader('Set-Cookie', sessionCookie(sessionToken))
  res.json({ message, data })
  // @else
  res.json({ message, data: login })
  // @end
}

router.post(
  '/register',
  limitByIp,
  validateMiddleware(registerSchema),
  async (req, res) => {
    const login = await authService.register(req.body)
    sendLogin(res.status(201), 'Registered successfully', login)
  }
)

// @if password
// @if passport
router.post(
  '/login',
  limitByIp,
  validateMiddleware(loginSchema),
  authenticateWith('local'),
  async (req, res) => {
    const user = await getUser(req.user!.id)
    sendLogin(res, 'Logged in successfully', await authService.startLogin(user))
  }
)

// @else
router.post(
  '/login',
  limitByIp,
  validateMiddleware(loginSchema),
  async (req, res) => {
    const login = await authService.login(req.body)
    sendLogin(res, 'Logged in successfully', login)
  }
)

// @end
// @end
// @if otp
router.post(
  '/login/send-code',
  limitByIp,
  validateMiddleware(sendLoginCodeSchema),
  (req, res) => {
    authService.sendLoginCode(req.body.identifier)
    res.json({ message: 'If the account exists, a code is on its way' })
  }
)

// @end
// @if otp
router.post(
  '/login/code',
  limitByIp,
  validateMiddleware(codeLoginSchema),
  async (req, res) => {
    const login = await authService.loginWithCode(req.body)
    sendLogin(res, 'Logged in successfully', login)
  }
)

// @end
// @if google
router.post(
  '/google',
  limitByIp,
  validateMiddleware(socialLoginSchema),
  async (req, res) => {
    const login = await authService.loginWithSocial('google', req.body)
    sendLogin(res, 'Logged in successfully', login)
  }
)

// @end
// @if apple
router.post(
  '/apple',
  limitByIp,
  validateMiddleware(socialLoginSchema),
  async (req, res) => {
    const login = await authService.loginWithSocial('apple', req.body)
    sendLogin(res, 'Logged in successfully', login)
  }
)

// @end
// @if tokens
router.post(
  '/refresh',
  validateMiddleware(refreshSchema),
  async (req, res) => {
    const data = await refreshLogin(req.body.refreshToken)
    res.json({ message: 'Token refreshed successfully', data })
  }
)

// @end
router.post(
  '/send-verification',
  limitByIp,
  requireAuth,
  validateMiddleware(sendVerificationSchema),
  async (req, res) => {
    await authService.sendVerification(req.user!.id, req.body.channel)
    res.json({ message: 'Code sent' })
  }
)

router.post(
  '/verify',
  limitByIp,
  requireAuth,
  validateMiddleware(verifySchema),
  async (req, res) => {
    const data = await authService.verify(req.user!.id, req.body)
    res.json({ message: 'Verified successfully', data })
  }
)

// @if password
router.post(
  '/forgot-password',
  limitByIp,
  validateMiddleware(forgotPasswordSchema),
  (req, res) => {
    authService.forgotPassword(req.body.identifier)
    res.json({ message: 'If the account exists, a code is on its way' })
  }
)

// @end
// @if password
router.post(
  '/reset-password',
  limitByIp,
  validateMiddleware(resetPasswordSchema),
  async (req, res) => {
    await authService.resetPassword(req.body)
    res.json({ message: 'Password reset successfully. Please log in.' })
  }
)

// @end
// @if password
router.post(
  '/change-password',
  limitByIp,
  requireAuth,
  validateMiddleware(changePasswordSchema),
  async (req, res) => {
    const login = await authService.changePassword(req.user!.id, req.body)
    sendLogin(res, 'Password changed successfully', login)
  }
)

// @end
// @if twofactor
router.get(
  '/2fa',
  requireAuth,
  async (req, res) => {
    const data = await twoFactor.getTwoFactorMethods(req.user!.id)
    res.json({ message: 'Methods retrieved successfully', data })
  }
)

// @end
// @if otp2
router.post(
  '/2fa/otp',
  limitByIp,
  requireAuth,
  async (req, res) => {
    const data = await twoFactor.enableOtp(req.user!.id)
    res.json({ message: 'Two-factor login is on', data })
  }
)

// @end
// @if totp
router.post(
  '/2fa/totp',
  limitByIp,
  requireAuth,
  async (req, res) => {
    const data = await twoFactor.setUpTotp(req.user!.id)
    res.json({ message: 'Scan the URL and confirm it with a code', data })
  }
)

// @end
// @if totp
router.post(
  '/2fa/totp/confirm',
  limitByIp,
  requireAuth,
  validateMiddleware(confirmTotpSchema),
  async (req, res) => {
    const data = await twoFactor.confirmTotp(req.user!.id, req.body.code)
    res.json({ message: 'Two-factor login is on', data })
  }
)

// @end
// @if passkey
router.post(
  '/2fa/passkeys/options',
  limitByIp,
  requireAuth,
  async (req, res) => {
    const data = await passkeySetupOptions(req.user!.id)
    res.json({ message: 'Pass this to startRegistration()', data })
  }
)

// @end
// @if passkey
router.post(
  '/2fa/passkeys',
  limitByIp,
  requireAuth,
  validateMiddleware(addPasskeySchema),
  async (req, res) => {
    const data = await twoFactor.addPasskey(req.user!.id, () => savePasskey(req.user!.id, req.body.passkey))
    res.status(201).json({ message: 'Two-factor login is on', data })
  }
)

// @end
// @if otp2
router.post(
  '/2fa/verify/send-code',
  limitByIp,
  validateMiddleware(twoFactorTokenSchema),
  async (req, res) => {
    await twoFactor.sendTwoFactorCode(req.body.token)
    res.json({ message: 'Code sent' })
  }
)

// @end
// @if passkey
router.post(
  '/2fa/verify/passkey-options',
  limitByIp,
  validateMiddleware(twoFactorTokenSchema),
  async (req, res) => {
    const data = await twoFactor.twoFactorPasskeyOptions(req.body.token)
    res.json({ message: 'Pass this to startAuthentication()', data })
  }
)

// @end
// @if twofactor
router.post(
  '/2fa/verify',
  limitByIp,
  validateMiddleware(twoFactorSchema),
  async (req, res) => {
    const login = await twoFactor.verifyTwoFactor(req.body)
    sendLogin(res, 'Logged in successfully', login)
  }
)

// @end
// @if twofactor
router.post(
  '/2fa/disable',
  limitByIp,
  validateMiddleware(twoFactorSchema),
  async (req, res) => {
    const login = await twoFactor.disableTwoFactor(req.body)
    sendLogin(res, 'Two-factor login is off', login)
  }
)

// @end
// @if twofactor
router.post(
  '/2fa/recovery-codes',
  limitByIp,
  validateMiddleware(twoFactorSchema),
  async (req, res) => {
    const login = await twoFactor.renewRecoveryCodes(req.body)
    sendLogin(res, 'Store these codes in a safe place', login)
  }
)

// @end
// @if session
router.post(
  '/logout',
  async (req, res) => {
    await authService.logout(readSessionToken(req.headers))
    res.setHeader('Set-Cookie', clearedSessionCookie())
    res.sendStatus(204)
  }
)

// @else
router.post(
  '/logout',
  validateMiddleware(refreshSchema),
  async (req, res) => {
    await authService.logout(req.body.refreshToken)
    res.sendStatus(204)
  }
)

// @end
router.post(
  '/logout-all',
  requireAuth,
  async (req, res) => {
    await authService.logoutAll(req.user!.id)
    // @if session
    res.setHeader('Set-Cookie', clearedSessionCookie())
    // @end
    res.sendStatus(204)
  }
)

router.get(
  '/me',
  requireAuth,
  async (req, res) => {
    const data = await authService.getProfile(req.user!.id)
    res.json({ message: 'User retrieved successfully', data })
  }
)

router.patch(
  '/me',
  requireAuth,
  validateMiddleware(updateProfileSchema),
  async (req, res) => {
    const data = await authService.updateProfile(req.user!.id, req.body)
    res.json({ message: 'Profile updated successfully', data })
  }
)

export default router
