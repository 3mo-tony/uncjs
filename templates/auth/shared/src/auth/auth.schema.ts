import { z } from 'zod'

import {
  CHANNELS,
  // @if email
  emailSchema,
  // @end
  identifierSchema,
  // @if phone
  phoneSchema,
  // @end
  // @if username
  usernameSchema
  // @end
} from './identifiers'

const name = z.string().trim().min(1).max(100)
const code = z.string().regex(/^\d{6}$/)
const channel = z.enum(CHANNELS).default(CHANNELS[0])
// @if password
const newPassword = z.string().min(8).max(128)
// Existing passwords only need a limit, so old rules never lock anyone out.
const password = z.string().min(1).max(128)
// @end

// @if both
export const registerSchema = z
  .object({
    name,
    email: emailSchema.optional(),
    phone: phoneSchema.optional(),
    // @if username
    username: usernameSchema.optional(),
    // @end
    // @if password
    password: newPassword
    // @end
  })
  .refine(({ email, phone }) => email || phone, { path: ['email'] })
// @else
export const registerSchema = z.object({
  name,
  // @if email
  email: emailSchema,
  // @end
  // @if phone
  phone: phoneSchema,
  // @end
  // @if username
  username: usernameSchema.optional(),
  // @end
  // @if password
  password: newPassword
  // @end
})
// @end
// @if password
export const loginSchema = z.object({ identifier: identifierSchema, password })
export const forgotPasswordSchema = z.object({ identifier: identifierSchema })
export const resetPasswordSchema = z.object({
  identifier: identifierSchema,
  code,
  newPassword
})
export const changePasswordSchema = z.object({
  currentPassword: password,
  newPassword
})
// @end
// @if otp
export const sendLoginCodeSchema = z.object({ identifier: identifierSchema })
export const codeLoginSchema = z.object({ identifier: identifierSchema, code })
// @end
// @if social
export const socialLoginSchema = z.object({
  idToken: z.string().min(1).max(5000),
  // @if apple
  /** Apple gives the name to your app only, and only the first time. */
  name: name.optional()
  // @end
})
// @end
export const sendVerificationSchema = z.object({ channel })
export const verifySchema = z.object({ channel, code })
export const updateProfileSchema = z.object({
  // @if username
  name: name.optional(),
  username: usernameSchema.optional()
  // @else
  name
  // @end
})
// @if twofactor

const token = z.string().min(1).max(256)
// @if passkey
/** What the browser returns. The WebAuthn library checks the contents. */
const passkey = z.looseObject({
  id: z.string().min(1).max(500),
  rawId: z.string(),
  type: z.literal('public-key'),
  response: z.looseObject({ clientDataJSON: z.string() })
})
// @end

export const twoFactorTokenSchema = z.object({ token })
export const twoFactorSchema = z.discriminatedUnion('method', [
  // @if otp2
  z.object({ token, method: z.literal('otp'), code }),
  // @end
  // @if totp
  z.object({ token, method: z.literal('totp'), code }),
  // @end
  // @if passkey
  z.object({ token, method: z.literal('passkey'), passkey }),
  // @end
  z.object({
    token,
    method: z.literal('recovery'),
    code: z.string().min(1).max(20)
  })
])
// @if totp
export const confirmTotpSchema = z.object({ code })
// @end
// @if passkey
export const addPasskeySchema = z.object({ passkey })
// @end
// @end

export type RegisterBody = z.infer<typeof registerSchema>
// @if password
export type LoginBody = z.infer<typeof loginSchema>
export type ForgotPasswordBody = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordBody = z.infer<typeof resetPasswordSchema>
export type ChangePasswordBody = z.infer<typeof changePasswordSchema>
// @end
// @if otp
export type SendLoginCodeBody = z.infer<typeof sendLoginCodeSchema>
export type CodeLoginBody = z.infer<typeof codeLoginSchema>
// @end
// @if social
export type SocialLoginBody = z.infer<typeof socialLoginSchema>
// @end
export type SendVerificationBody = z.infer<typeof sendVerificationSchema>
export type VerifyBody = z.infer<typeof verifySchema>
export type UpdateProfileBody = z.infer<typeof updateProfileSchema>
// @if twofactor
export type TwoFactorTokenBody = z.infer<typeof twoFactorTokenSchema>
export type TwoFactorBody = z.infer<typeof twoFactorSchema>
// @if totp
export type ConfirmTotpBody = z.infer<typeof confirmTotpSchema>
// @end
// @if passkey
export type AddPasskeyBody = z.infer<typeof addPasskeySchema>
// @end
// @end
