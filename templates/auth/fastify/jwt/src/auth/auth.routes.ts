import { validateMiddleware } from '@middlewares'
import { FastifyInstance } from 'fastify'

import { limitByIp, requireAuth } from './auth.guard'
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
import { authService } from './auth.service'
import { refreshLogin } from './login'
import { RefreshBody, refreshSchema } from './refresh.schema'

export default async function authRoutes(app: FastifyInstance) {
  app.post<{ Body: RegisterBody }>(
    '/register',
    { onRequest: limitByIp, preHandler: validateMiddleware(registerSchema) },
    async (req, reply) => {
      const data = await authService.register(req.body)
      return reply.status(201).send({ message: 'Registered successfully', data })
    }
  )

  app.post<{ Body: LoginBody }>(
    '/login',
    { onRequest: limitByIp, preHandler: validateMiddleware(loginSchema) },
    async (req) => {
      const data = await authService.login(req.body)
      return { message: 'Logged in successfully', data }
    }
  )

  app.post<{ Body: RefreshBody }>(
    '/refresh',
    { preHandler: validateMiddleware(refreshSchema) },
    async (req) => {
      const data = await refreshLogin(req.body.refreshToken)
      return { message: 'Token refreshed successfully', data }
    }
  )

  app.post<{ Body: VerifyEmailBody }>(
    '/verify-email',
    { onRequest: limitByIp, preHandler: validateMiddleware(verifyEmailSchema) },
    async (req) => {
      await authService.verifyEmail(req.body.token)
      return { message: 'Email verified successfully' }
    }
  )

  app.post(
    '/resend-verification',
    { onRequest: [limitByIp, requireAuth] },
    async (req) => {
      await authService.resendVerification(req.user!.id)
      return { message: 'Verification email sent' }
    }
  )

  app.post<{ Body: ForgotPasswordBody }>(
    '/forgot-password',
    { onRequest: limitByIp, preHandler: validateMiddleware(forgotPasswordSchema) },
    async (req) => {
      authService.forgotPassword(req.body.email)
      return { message: 'If the account exists, an email is on its way' }
    }
  )

  app.post<{ Body: ResetPasswordBody }>(
    '/reset-password',
    { onRequest: limitByIp, preHandler: validateMiddleware(resetPasswordSchema) },
    async (req) => {
      await authService.resetPassword(req.body)
      return { message: 'Password reset successfully. Please log in.' }
    }
  )

  app.post<{ Body: ChangePasswordBody }>(
    '/change-password',
    { onRequest: [limitByIp, requireAuth], preHandler: validateMiddleware(changePasswordSchema) },
    async (req) => {
      const data = await authService.changePassword(req.user!.id, req.body)
      return { message: 'Password changed successfully', data }
    }
  )

  app.post<{ Body: RefreshBody }>(
    '/logout',
    { preHandler: validateMiddleware(refreshSchema) },
    async (req, reply) => {
      await authService.logout(req.body.refreshToken)
      return reply.status(204).send()
    }
  )

  app.post('/logout-all', { onRequest: requireAuth }, async (req, reply) => {
    await authService.logoutAll(req.user!.id)
    return reply.status(204).send()
  })

  app.get('/me', { onRequest: requireAuth }, async (req) => {
    const data = await authService.getProfile(req.user!.id)
    return { message: 'User retrieved successfully', data }
  })

  app.patch<{ Body: UpdateProfileBody }>(
    '/me',
    {
      onRequest: requireAuth,
      preHandler: validateMiddleware(updateProfileSchema)
    },
    async (req) => {
      const data = await authService.updateProfile(req.user!.id, req.body)
      return { message: 'Profile updated successfully', data }
    }
  )
}
