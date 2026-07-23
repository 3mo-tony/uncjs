import { PrismaClient } from '@prisma/client'

class DatabaseLoader {
  private client: PrismaClient | null = null

  async authenticate() {
    this.client = new PrismaClient()
    await this.client.$connect()
  }

  getConnection() {
    if (!this.client) {
      throw new Error('Database connection is not initialized')
    }
    return this.client
  }

  async disconnect() {
    await this.client?.$disconnect()
  }
}

export const databaseLoader = new DatabaseLoader()
export const prisma = () => databaseLoader.getConnection()
