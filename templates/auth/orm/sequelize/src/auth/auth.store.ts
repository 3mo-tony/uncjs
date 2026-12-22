// @if passkey
import { AuthTokenModel, PasskeyModel, UserModel } from '@models'
// @else
import { AuthTokenModel, UserModel } from '@models'
// @end
import { literal, Op } from 'sequelize'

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

type UserInstance = InstanceType<typeof UserModel>
type TokenInstance = InstanceType<typeof AuthTokenModel>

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

const toStored = (user: UserInstance): StoredUser => ({
  id: String(user.id),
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

const toToken = (token: TokenInstance | null): StoredToken | null =>
  token && { userId: String(token.userId), expiresAt: token.expiresAt }

/** Everything the auth feature reads from or writes to the database. */
export const authStore = {
  async createUser(user: NewUser): Promise<StoredUser> {
    // Reads the record again, because defaults of the database are missing in it.
    const { id } = await UserModel.create(user as never)
    return (await this.findUser('id', String(id)))!
  },

  async findUser(field: UserField, value: string): Promise<StoredUser | null> {
    const user = await UserModel.findOne({
      where: { [field]: field === 'id' ? Number(value) : value }
    })
    return user && toStored(user)
  },

  async updateUser(id: string, changes: UserChanges): Promise<void> {
    await UserModel.update(changes, { where: { id: Number(id) } })
  },

  // @if totp
  /** Only one caller can use a step, and never an older one again. */
  async useTotpStep(id: string, step: number): Promise<boolean> {
    const [count] = await UserModel.update(
      { totpStep: step },
      { where: { id: Number(id), totpStep: { [Op.lt]: step } } }
    )
    return count === 1
  },

  // @end
  async createToken(
    type: string,
    tokenHash: string,
    { userId, expiresAt }: StoredToken
  ): Promise<void> {
    await AuthTokenModel.destroy({
      where: { userId: Number(userId), expiresAt: { [Op.lt]: new Date() } }
    })
    await AuthTokenModel.create({
      type,
      tokenHash,
      userId: Number(userId),
      expiresAt
    })
  },

  async findToken(type: string, tokenHash: string): Promise<StoredToken | null> {
    return toToken(await AuthTokenModel.findOne({ where: { type, tokenHash } }))
  },

  /** Deletes the token and returns it. Only one caller can ever get it. */
  async takeToken(type: string, tokenHash: string): Promise<StoredToken | null> {
    const where = { type, tokenHash }
    const token = await AuthTokenModel.findOne({ where })
    const deleted = await AuthTokenModel.destroy({ where })
    return deleted === 1 ? toToken(token) : null
  },

  /** Returns false when there is no such token, or it had too many attempts. */
  async countAttempt(
    userId: string,
    type: string,
    max: number
  ): Promise<boolean> {
    const [count] = await AuthTokenModel.update(
      { attempts: literal('attempts + 1') },
      { where: { userId: Number(userId), type, attempts: { [Op.lt]: max } } }
    )
    return count > 0
  },

  /** Without a type, everything that gives access is deleted. */
  async deleteTokens(userId: string, type?: string): Promise<void> {
    await AuthTokenModel.destroy({
      where: { userId: Number(userId), ...(type && { type }) }
    })
  },
  // @if passkey

  async createPasskey(userId: string, passkey: StoredPasskey): Promise<void> {
    await PasskeyModel.create({ userId: Number(userId), ...passkey })
  },

  async findPasskeys(userId: string): Promise<StoredPasskey[]> {
    return PasskeyModel.findAll({ where: { userId: Number(userId) } })
  },

  async updatePasskeyCounter(credentialId: string, counter: number) {
    await PasskeyModel.update({ counter }, { where: { credentialId } })
  },

  async deletePasskeys(userId: string): Promise<void> {
    await PasskeyModel.destroy({ where: { userId: Number(userId) } })
  }
  // @end
}
