import { getDatabaseConnection } from '@loaders'
import { Prisma } from '@prisma/client'

import {
  NewUser,
  // @if passkey
  StoredPasskey,
  // @end
  StoredToken,
  StoredUser,
  UserChanges,
  UserProfile
} from './auth.types'

const prisma = getDatabaseConnection()

interface UserRecord {
  id: string
  name: string
  // @if email
  // @if both
  email: string | null
  // @else
  email: string
  // @end
  emailVerifiedAt: Date | null
  // @end
  // @if phone
  // @if both
  phone: string | null
  // @else
  phone: string
  // @end
  phoneVerifiedAt: Date | null
  // @end
  // @if username
  username: string | null
  // @end
  // @if password
  passwordHash: string | null
  // @end
  // @if otp2
  otpEnabled: boolean
  // @end
  // @if totp
  totpSecret: string | null
  totpStep: number | null
  // @end
  role: string
  createdAt: Date
}

type UserField =
  | 'id'
  // @if email
  | 'email'
  // @end
  // @if phone
  | 'phone'
  // @end
  // @if username
  | 'username'
  // @end
  // @if google
  | 'googleId'
  // @end
  // @if apple
  | 'appleId'
  // @end

const toStored = (user: UserRecord): StoredUser => ({
  id: user.id,
  name: user.name,
  // @if email
  email: user.email,
  // @end
  // @if phone
  phone: user.phone,
  // @end
  // @if username
  username: user.username ?? null,
  // @end
  role: user.role,
  // @if both
  verified: Boolean(user.emailVerifiedAt || user.phoneVerifiedAt),
  // @end
  // @if !phone
  verified: Boolean(user.emailVerifiedAt),
  // @end
  // @if !email
  verified: Boolean(user.phoneVerifiedAt),
  // @end
  // @if email
  emailVerified: Boolean(user.emailVerifiedAt),
  // @end
  // @if phone
  phoneVerified: Boolean(user.phoneVerifiedAt),
  // @end
  // @if password
  passwordHash: user.passwordHash ?? null,
  // @end
  // @if otp2
  otpEnabled: Boolean(user.otpEnabled),
  // @end
  // @if totp
  totpSecret: user.totpSecret ?? null,
  totpStep: user.totpStep ?? null,
  // @end
  createdAt: user.createdAt
})

/** What clients may see. */
export function toProfile(user: StoredUser): UserProfile {
  const {
    // @if password
    passwordHash: _passwordHash,
    // @end
    // @if otp2
    otpEnabled: _otpEnabled,
    // @end
    // @if totp
    totpSecret: _totpSecret,
    totpStep: _totpStep,
    // @end
    ...profile
  } = user
  return profile
}

/** Everything the auth feature reads from or writes to the database. */
export const authStore = {
  async createUser(user: NewUser): Promise<StoredUser> {
    const data = user as Prisma.UserCreateInput
    return toStored(await prisma.user.create({ data }))
  },

  async findUser(field: UserField, value: string): Promise<StoredUser | null> {
    const user = await prisma.user.findFirst({ where: { [field]: value } })
    return user && toStored(user)
  },

  async updateUser(id: string, changes: UserChanges): Promise<void> {
    await prisma.user.updateMany({ where: { id }, data: changes })
  },

  // @if totp
  /** Only one caller can use a step, and never an older one again. */
  async useTotpStep(id: string, step: number): Promise<boolean> {
    const { count } = await prisma.user.updateMany({
      where: { id, totpStep: { lt: step } },
      data: { totpStep: step }
    })
    return count === 1
  },

  // @end
  async createToken(
    type: string,
    tokenHash: string,
    { userId, expiresAt }: StoredToken
  ): Promise<void> {
    await prisma.authToken.deleteMany({
      where: { userId, expiresAt: { lt: new Date() } }
    })
    await prisma.authToken.create({
      data: { type, tokenHash, userId, expiresAt }
    })
  },

  async findToken(type: string, tokenHash: string): Promise<StoredToken | null> {
    return prisma.authToken.findFirst({ where: { type, tokenHash } })
  },

  /** Deletes the token and returns it. Only one caller can ever get it. */
  async takeToken(type: string, tokenHash: string): Promise<StoredToken | null> {
    const token = await prisma.authToken.findFirst({
      where: { type, tokenHash }
    })
    const { count } = await prisma.authToken.deleteMany({
      where: { type, tokenHash }
    })
    return count === 1 ? token : null
  },

  /** Returns false when there is no such token, or it had too many attempts. */
  async countAttempt(
    userId: string,
    type: string,
    max: number
  ): Promise<boolean> {
    const { count } = await prisma.authToken.updateMany({
      where: { userId, type, attempts: { lt: max } },
      data: { attempts: { increment: 1 } }
    })
    return count > 0
  },

  /** Without a type, everything that gives access is deleted. */
  async deleteTokens(userId: string, type?: string): Promise<void> {
    await prisma.authToken.deleteMany({ where: { userId, type } })
  },
  // @if passkey

  async createPasskey(userId: string, passkey: StoredPasskey): Promise<void> {
    await prisma.passkey.create({ data: { userId, ...passkey } })
  },

  async findPasskeys(userId: string): Promise<StoredPasskey[]> {
    return prisma.passkey.findMany({ where: { userId } })
  },

  async updatePasskeyCounter(credentialId: string, counter: number) {
    await prisma.passkey.updateMany({
      where: { credentialId },
      data: { counter }
    })
  },

  async deletePasskeys(userId: string): Promise<void> {
    await prisma.passkey.deleteMany({ where: { userId } })
  }
  // @end
}
