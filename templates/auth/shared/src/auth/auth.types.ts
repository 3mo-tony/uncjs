/** The logged-in user, available on every request that passed the guard. */
export interface AuthUser {
  id: string
  role: string
  /** Whether the user confirmed an email address or phone number */
  verified: boolean
}

/** The user as sent to clients. Add your own fields here. */
export interface UserProfile extends AuthUser {
  name: string
  // @if both
  email: string | null
  phone: string | null
  // @end
  // @if !phone
  email: string
  // @end
  // @if !email
  phone: string
  // @end
  // @if username
  username: string | null
  // @end
  // @if email
  emailVerified: boolean
  // @end
  // @if phone
  phoneVerified: boolean
  // @end
  createdAt: Date
}

/** The user inside the auth feature. Never send this to clients. */
export interface StoredUser extends UserProfile {
  // @if password
  /** Empty for accounts that never chose a password */
  passwordHash: string | null
  // @end
  // @if otp2
  otpEnabled: boolean
  // @end
  // @if totp
  /** Encrypted */
  totpSecret: string | null
  /** The last 30-second step that was used. Empty until the app is confirmed. */
  totpStep: number | null
  // @end
}

export interface UserChanges {
  name?: string
  // @if email
  // @if both
  email?: string | null
  // @else
  email?: string
  // @end
  emailVerifiedAt?: Date
  // @end
  // @if phone
  // @if both
  phone?: string | null
  // @else
  phone?: string
  // @end
  phoneVerifiedAt?: Date
  // @end
  // @if username
  username?: string
  // @end
  // @if password
  passwordHash?: string | null
  // @end
  // @if google
  googleId?: string | null
  // @end
  // @if apple
  appleId?: string | null
  // @end
  // @if otp2
  otpEnabled?: boolean
  // @end
  // @if totp
  totpSecret?: string | null
  totpStep?: number | null
  // @end
}

export type NewUser = UserChanges & { name: string }

export interface StoredToken {
  userId: string
  expiresAt: Date
}
// @if passkey

export interface StoredPasskey {
  credentialId: string
  /** Base64 */
  publicKey: string
  counter: number
}
// @end
