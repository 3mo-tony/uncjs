import { validateMiddleware } from '@middlewares'
import { Router } from 'express'

import { authenticateWith, limitByIp, requireAuth } from './auth.guard'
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
import { createLogin, refreshLogin } from './login'
import { refreshSchema } from './refresh.schema'

const router = Router()

router.post(
  '/register',
  limitByIp,
  validateMiddleware(registerSchema),
  async (req, res) => {
    const data = await authService.register(req.body)
    res.status(201).json({ message: 'Registered successfully', data })
  }
)

router.post(
  '/login',
  limitByIp,
  validateMiddleware(loginSchema),
  authenticateWith('local'),
  async (req, res) => {
    const data = await authService.getProfile(req.user!.id).then(createLogin)
    res.json({ message: 'Logged in successfully', data })
  }
)

router.post(
  '/refresh',
  validateMiddleware(refreshSchema),
  async (req, res) => {
    const data = await refreshLogin(req.body.refreshToken)
    res.json({ message: 'Token refreshed successfully', data })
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
    const data = await authService.changePassword(req.user!.id, req.body)
    res.json({ message: 'Password changed successfully', data })
  }
)

router.post('/logout', validateMiddleware(refreshSchema), async (req, res) => {
  await authService.logout(req.body.refreshToken)
  res.sendStatus(204)
})

router.post('/logout-all', requireAuth, async (req, res) => {
  await authService.logoutAll(req.user!.id)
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
