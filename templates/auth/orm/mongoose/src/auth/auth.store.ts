// @if passkey
import { AuthTokenModel, PasskeyModel, UserModel } from '@models'
// @else
import { AuthTokenModel, UserModel } from '@models'
// @end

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

type UserDocument = InstanceType<typeof UserModel>
type TokenDocument = InstanceType<typeof AuthTokenModel>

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

const toStored = (user: UserDocument): StoredUser => ({
  id: user.id,
  name: user.name,
  // @if email
  // @if both
  email: user.email ?? null,
  // @else
  email: user.email,
  // @end
  // @end
  // @if phone
  // @if both
  phone: user.phone ?? null,
  // @else
  phone: user.phone,
  // @end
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

const toToken = (token: TokenDocument | null): StoredToken | null =>
  token && { userId: token.userId.toString(), expiresAt: token.expiresAt }

/** Everything the auth feature reads from or writes to the database. */
export const authStore = {
  async createUser(user: NewUser): Promise<StoredUser> {
    return toStored(await UserModel.create(user))
  },

  async findUser(field: UserField, value: string): Promise<StoredUser | null> {
    const user = await UserModel.findOne({
      [field === 'id' ? '_id' : field]: value
    })
    return user && toStored(user)
  },

  async updateUser(id: string, changes: UserChanges): Promise<void> {
    const entries = Object.entries(changes)
    // Unique indexes only skip fields that are missing, not fields set to null.
    await UserModel.updateOne(
      { _id: id },
      {
        $set: Object.fromEntries(entries.filter(([, value]) => value !== null)),
        $unset: Object.fromEntries(entries.filter(([, value]) => value === null))
      }
    )
  },

  // @if totp
  /** Only one caller can use a step, and never an older one again. */
  async useTotpStep(id: string, step: number): Promise<boolean> {
    const { modifiedCount } = await UserModel.updateOne(
      { _id: id, totpStep: { $lt: step } },
      { totpStep: step }
    )
    return modifiedCount === 1
  },

  // @end
  async createToken(
    type: string,
    tokenHash: string,
    token: StoredToken
  ): Promise<void> {
    await AuthTokenModel.create({ type, tokenHash, ...token })
  },

  async findToken(type: string, tokenHash: string): Promise<StoredToken | null> {
    return toToken(await AuthTokenModel.findOne({ type, tokenHash }))
  },

  /** Deletes the token and returns it. Only one caller can ever get it. */
  async takeToken(type: string, tokenHash: string): Promise<StoredToken | null> {
    return toToken(await AuthTokenModel.findOneAndDelete({ type, tokenHash }))
  },

  /** Returns false when there is no such token, or it had too many attempts. */
  async countAttempt(
    userId: string,
    type: string,
    max: number
  ): Promise<boolean> {
    const { modifiedCount } = await AuthTokenModel.updateMany(
      { userId, type, attempts: { $lt: max } },
      { $inc: { attempts: 1 } }
    )
    return modifiedCount > 0
  },

  /** Without a type, everything that gives access is deleted. */
  async deleteTokens(userId: string, type?: string): Promise<void> {
    await AuthTokenModel.deleteMany({ userId, ...(type && { type }) })
  },
  // @if passkey

  async createPasskey(userId: string, passkey: StoredPasskey): Promise<void> {
    await PasskeyModel.create({ userId, ...passkey })
  },

  async findPasskeys(userId: string): Promise<StoredPasskey[]> {
    return PasskeyModel.find({ userId })
  },

  async updatePasskeyCounter(credentialId: string, counter: number) {
    await PasskeyModel.updateOne({ credentialId }, { counter })
  },

  async deletePasskeys(userId: string): Promise<void> {
    await PasskeyModel.deleteMany({ userId })
  }
  // @end
}
