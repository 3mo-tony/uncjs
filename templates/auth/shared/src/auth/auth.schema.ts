import { z } from 'zod'

const name = z.string().trim().min(1).max(100)
const email = z.string().trim().toLowerCase().pipe(z.email().max(254))
const newPassword = z.string().min(8).max(128)
// Existing passwords only need a limit, so old rules never lock anyone out.
const password = z.string().min(1).max(128)
const token = z.string().min(1).max(256)

export const registerSchema = z.object({ name, email, password: newPassword })
export const loginSchema = z.object({ email, password })
export const updateProfileSchema = z.object({ name })
export const changePasswordSchema = z.object({
  currentPassword: password,
  newPassword
})
export const verifyEmailSchema = z.object({ token })
export const forgotPasswordSchema = z.object({ email })
export const resetPasswordSchema = z.object({ token, newPassword })

export type RegisterBody = z.infer<typeof registerSchema>
export type LoginBody = z.infer<typeof loginSchema>
export type UpdateProfileBody = z.infer<typeof updateProfileSchema>
export type ChangePasswordBody = z.infer<typeof changePasswordSchema>
export type VerifyEmailBody = z.infer<typeof verifyEmailSchema>
export type ForgotPasswordBody = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordBody = z.infer<typeof resetPasswordSchema>
