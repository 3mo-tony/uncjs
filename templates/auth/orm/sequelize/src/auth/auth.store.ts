import { AuthTokenModel, UserModel } from '@models'
import { Op } from 'sequelize'

import {
  NewUser,
  StoredToken,
  TokenType,
  UserChanges,
  UserProfile
} from './auth.types'

type UserInstance = InstanceType<typeof UserModel>

const toProfile = (user: UserInstance): UserProfile => ({
  id: String(user.id),
  name: user.name,
  email: user.email,
  role: user.role,
  emailVerified: Boolean(user.emailVerifiedAt),
  createdAt: user.createdAt
})

type TokenInstance = InstanceType<typeof AuthTokenModel>

const toToken = (token: TokenInstance | null): StoredToken | null =>
  token && { userId: String(token.userId), expiresAt: token.expiresAt }

/** Everything the auth feature reads from or writes to the database. */
export const authStore = {
  async createUser(user: NewUser): Promise<UserProfile> {
    return toProfile(await UserModel.create(user))
  },

  async findUserByEmail(
    email: string
  ): Promise<(UserProfile & { passwordHash: string }) | null> {
    const user = await UserModel.findOne({ where: { email } })
    return user && { ...toProfile(user), passwordHash: user.passwordHash }
  },

  async findUserById(id: string): Promise<UserProfile | null> {
    const user = await UserModel.findByPk(Number(id))
    return user && toProfile(user)
  },

  async updateUser(id: string, changes: UserChanges): Promise<void> {
    await UserModel.update(changes, { where: { id: Number(id) } })
  },

  async createToken(
    type: TokenType,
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

  async findToken(
    type: TokenType,
    tokenHash: string
  ): Promise<StoredToken | null> {
    return toToken(await AuthTokenModel.findOne({ where: { type, tokenHash } }))
  },

  /** Deletes the token and returns it. Only one caller can ever get it. */
  async takeToken(
    type: TokenType,
    tokenHash: string
  ): Promise<StoredToken | null> {
    const where = { type, tokenHash }
    const token = await AuthTokenModel.findOne({ where })
    const deleted = await AuthTokenModel.destroy({ where })
    return deleted === 1 ? toToken(token) : null
  },

  async deleteTokens(userId: string, type: TokenType): Promise<void> {
    await AuthTokenModel.destroy({ where: { userId: Number(userId), type } })
  }
}
