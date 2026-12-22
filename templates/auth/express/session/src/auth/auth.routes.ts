import { validateMiddleware } from '@middlewares'
import { Router } from 'express'

import { limitByIp, requireAuth } from './auth.guard'
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema
} from './auth.schema'
import { authService } from './auth.service'
import {
  clearedSessionCookie,
  readSessionToken,
  sessionCookie
} from './session-cookie'

const router = Router()

router.post(
  '/register',
  limitByIp,
  validateMiddleware(registerSchema),
  async (req, res) => {
    const { user, sessionToken } = await authService.register(req.body)
    res.setHeader('Set-Cookie', sessionCookie(sessionToken))
    res.status(201).json({ message: 'Registered successfully', data: { user } })
  }
)

router.post(
  '/login',
  limitByIp,
  validateMiddleware(loginSchema),
  async (req, res) => {
    const { user, sessionToken } = await authService.login(req.body)
    res.setHeader('Set-Cookie', sessionCookie(sessionToken))
    res.json({ message: 'Logged in successfully', data: { user } })
  }
)

router.post(
  '/verify-email',
  limitByIp,
  validateMiddleware(verifyEmailSchema),
  async (req, res) => {
    await authService.verifyEmail(req.body.token)
    res.json({ message: 'Email verified successfully' })
  }
)

router.post(
  '/resend-verification',
  limitByIp,
  requireAuth,
  async (req, res) => {
    await authService.resendVerification(req.user!.id)
    res.json({ message: 'Verification email sent' })
  }
)

router.post(
  '/forgot-password',
  limitByIp,
  validateMiddleware(forgotPasswordSchema),
  (req, res) => {
    authService.forgotPassword(req.body.email)
    res.json({ message: 'If the account exists, an email is on its way' })
  }
)

router.post(
  '/reset-password',
  limitByIp,
  validateMiddleware(resetPasswordSchema),
  async (req, res) => {
    await authService.resetPassword(req.body)
    res.json({ message: 'Password reset successfully. Please log in.' })
  }
)

router.post(
  '/change-password',
  limitByIp,
  requireAuth,
  validateMiddleware(changePasswordSchema),
  async (req, res) => {
    const { user, sessionToken } = await authService.changePassword(req.user!.id, req.body)
    res.setHeader('Set-Cookie', sessionCookie(sessionToken))
    res.json({ message: 'Password changed successfully', data: { user } })
  }
)

router.post('/logout', async (req, res) => {
  await authService.logout(readSessionToken(req.headers))
  res.setHeader('Set-Cookie', clearedSessionCookie())
  res.sendStatus(204)
})

router.post('/logout-all', requireAuth, async (req, res) => {
  await authService.logoutAll(req.user!.id)
  res.setHeader('Set-Cookie', clearedSessionCookie())
  res.sendStatus(204)
})

router.get('/me', requireAuth, async (req, res) => {
  const data = await authService.getProfile(req.user!.id)
  res.json({ message: 'User retrieved successfully', data })
})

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
