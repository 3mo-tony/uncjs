/** The logged-in user, available on every request that passed the guard. */
export interface AuthUser {
  id: string
  email: string
  role: string
  emailVerified: boolean
}

/** The user as sent to clients. Add your own fields here. */
export interface UserProfile extends AuthUser {
  name: string
  createdAt: Date
}

export interface NewUser {
  name: string
  email: string
  passwordHash: string
}

export type UserChanges = Partial<
  Pick<NewUser, 'name' | 'passwordHash'> & { emailVerifiedAt: Date }
>

export type TokenType = 'login' | 'verify-email' | 'reset-password'

export interface StoredToken {
  userId: string
  expiresAt: Date
}
