import { getDatabaseConnection } from '@loaders'

import {
  NewUser,
  StoredToken,
  TokenType,
  UserChanges,
  UserProfile
} from './auth.types'

const prisma = getDatabaseConnection()

interface UserRecord extends NewUser {
  id: string
  role: string
  emailVerifiedAt: Date | null
  createdAt: Date
}

const toProfile = (user: UserRecord): UserProfile => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  emailVerified: Boolean(user.emailVerifiedAt),
  createdAt: user.createdAt
})

/** Everything the auth feature reads from or writes to the database. */
export const authStore = {
  async createUser(user: NewUser): Promise<UserProfile> {
    return toProfile(await prisma.user.create({ data: user }))
  },

  async findUserByEmail(
    email: string
  ): Promise<(UserProfile & { passwordHash: string }) | null> {
    const user = await prisma.user.findUnique({ where: { email } })
    return user && { ...toProfile(user), passwordHash: user.passwordHash }
  },

  async findUserById(id: string): Promise<UserProfile | null> {
    const user = await prisma.user.findUnique({ where: { id } })
    return user && toProfile(user)
  },

  async updateUser(id: string, changes: UserChanges): Promise<void> {
    await prisma.user.updateMany({ where: { id }, data: changes })
  },

  async createToken(
    type: TokenType,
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

  async findToken(
    type: TokenType,
    tokenHash: string
  ): Promise<StoredToken | null> {
    return prisma.authToken.findFirst({ where: { type, tokenHash } })
  },

  /** Deletes the token and returns it. Only one caller can ever get it. */
  async takeToken(
    type: TokenType,
    tokenHash: string
  ): Promise<StoredToken | null> {
    const token = await prisma.authToken.findFirst({
      where: { type, tokenHash }
    })
    const { count } = await prisma.authToken.deleteMany({
      where: { type, tokenHash }
    })
    return count === 1 ? token : null
  },

  async deleteTokens(userId: string, type: TokenType): Promise<void> {
    await prisma.authToken.deleteMany({ where: { userId, type } })
  }
}
