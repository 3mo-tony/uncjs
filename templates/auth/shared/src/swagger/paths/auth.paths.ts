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
} from '../../auth/auth.schema'
// @if tokens
import { refreshSchema } from '../../auth/refresh.schema'
// @end
import { operation } from '../crud'

const tag = 'Auth'

export const authPaths = {
  '/auth/register': {
    post: operation({ tag, summary: 'Register', status: 201, body: registerSchema }),
  },
  // @if password
  '/auth/login': {
    post: operation({ tag, summary: 'Log in', body: loginSchema }),
  },
  // @end
  // @if otp
  '/auth/login/send-code': {
    post: operation({ tag, summary: 'Send a login code', body: sendLoginCodeSchema }),
  },
  // @end
  // @if otp
  '/auth/login/code': {
    post: operation({ tag, summary: 'Log in with a code', body: codeLoginSchema }),
  },
  // @end
  // @if google
  '/auth/google': {
    post: operation({ tag, summary: 'Log in with Google', body: socialLoginSchema }),
  },
  // @end
  // @if apple
  '/auth/apple': {
    post: operation({ tag, summary: 'Log in with Apple', body: socialLoginSchema }),
  },
  // @end
  // @if tokens
  '/auth/refresh': {
    post: operation({ tag, summary: 'Get new tokens', body: refreshSchema }),
  },
  // @end
  '/auth/send-verification': {
    post: operation({ tag, summary: 'Send a verification code', isProtected: true, body: sendVerificationSchema }),
  },
  '/auth/verify': {
    post: operation({ tag, summary: 'Verify the email or phone number', isProtected: true, body: verifySchema }),
  },
  // @if password
  '/auth/forgot-password': {
    post: operation({ tag, summary: 'Send a password reset code', body: forgotPasswordSchema }),
  },
  // @end
  // @if password
  '/auth/reset-password': {
    post: operation({ tag, summary: 'Reset the password', body: resetPasswordSchema }),
  },
  // @end
  // @if password
  '/auth/change-password': {
    post: operation({ tag, summary: 'Change the password', isProtected: true, body: changePasswordSchema }),
  },
  // @end
  // @if twofactor
  '/auth/2fa': {
    get: operation({ tag, summary: 'My two-factor methods', isProtected: true }),
  },
  // @end
  // @if otp2
  '/auth/2fa/otp': {
    post: operation({ tag, summary: 'Turn on codes by message', isProtected: true }),
  },
  // @end
  // @if totp
  '/auth/2fa/totp': {
    post: operation({ tag, summary: 'Set up an authenticator app', isProtected: true }),
  },
  // @end
  // @if totp
  '/auth/2fa/totp/confirm': {
    post: operation({ tag, summary: 'Confirm the authenticator app', isProtected: true, body: confirmTotpSchema }),
  },
  // @end
  // @if passkey
  '/auth/2fa/passkeys/options': {
    post: operation({ tag, summary: 'Start adding a passkey', isProtected: true }),
  },
  // @end
  // @if passkey
  '/auth/2fa/passkeys': {
    post: operation({ tag, summary: 'Add a passkey', status: 201, isProtected: true, body: addPasskeySchema }),
  },
  // @end
  // @if otp2
  '/auth/2fa/verify/send-code': {
    post: operation({ tag, summary: 'Send the second factor code', body: twoFactorTokenSchema }),
  },
  // @end
  // @if passkey
  '/auth/2fa/verify/passkey-options': {
    post: operation({ tag, summary: 'Start using a passkey', body: twoFactorTokenSchema }),
  },
  // @end
  // @if twofactor
  '/auth/2fa/verify': {
    post: operation({ tag, summary: 'Finish the login', body: twoFactorSchema }),
  },
  // @end
  // @if twofactor
  '/auth/2fa/disable': {
    post: operation({ tag, summary: 'Turn two-factor login off', body: twoFactorSchema }),
  },
  // @end
  // @if twofactor
  '/auth/2fa/recovery-codes': {
    post: operation({ tag, summary: 'Get new recovery codes', body: twoFactorSchema }),
  },
  // @end
  '/auth/logout': {
    // @if session
    post: operation({ tag, summary: 'Log out', status: 204 }),
    // @else
    post: operation({ tag, summary: 'Log out', status: 204, body: refreshSchema }),
    // @end
  },
  '/auth/logout-all': {
    post: operation({ tag, summary: 'Log out everywhere', status: 204, isProtected: true }),
  },
  '/auth/me': {
    get: operation({ tag, summary: 'My profile', isProtected: true }),
    patch: operation({ tag, summary: 'Update my profile', isProtected: true, body: updateProfileSchema }),
  },
}
