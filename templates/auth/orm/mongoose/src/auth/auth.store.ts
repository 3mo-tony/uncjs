import { AuthTokenModel, UserModel } from '@models'

import {
  NewUser,
  StoredToken,
  TokenType,
  UserChanges,
  UserProfile
} from './auth.types'

type UserDocument = InstanceType<typeof UserModel>

const toProfile = (user: UserDocument): UserProfile => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  emailVerified: Boolean(user.emailVerifiedAt),
  createdAt: user.createdAt
})

type TokenDocument = InstanceType<typeof AuthTokenModel>

const toToken = (token: TokenDocument | null): StoredToken | null =>
  token && { userId: token.userId.toString(), expiresAt: token.expiresAt }

/** Everything the auth feature reads from or writes to the database. */
export const authStore = {
  async createUser(user: NewUser): Promise<UserProfile> {
    return toProfile(await UserModel.create(user))
  },

  async findUserByEmail(
    email: string
  ): Promise<(UserProfile & { passwordHash: string }) | null> {
    const user = await UserModel.findOne({ email }).select('+passwordHash')
    return user && { ...toProfile(user), passwordHash: user.passwordHash }
  },

  async findUserById(id: string): Promise<UserProfile | null> {
    const user = await UserModel.findById(id)
    return user && toProfile(user)
  },

  async updateUser(id: string, changes: UserChanges): Promise<void> {
    await UserModel.updateOne({ _id: id }, changes)
  },

  async createToken(
    type: TokenType,
    tokenHash: string,
    token: StoredToken
  ): Promise<void> {
    await AuthTokenModel.create({ type, tokenHash, ...token })
  },

  async findToken(
    type: TokenType,
    tokenHash: string
  ): Promise<StoredToken | null> {
    return toToken(await AuthTokenModel.findOne({ type, tokenHash }))
  },

  /** Deletes the token and returns it. Only one caller can ever get it. */
  async takeToken(
    type: TokenType,
    tokenHash: string
  ): Promise<StoredToken | null> {
    return toToken(await AuthTokenModel.findOneAndDelete({ type, tokenHash }))
  },

  async deleteTokens(userId: string, type: TokenType): Promise<void> {
    await AuthTokenModel.deleteMany({ userId, type })
  }
}
