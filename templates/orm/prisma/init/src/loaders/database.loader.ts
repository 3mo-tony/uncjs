{{prismaAdapterImport}}
import { PrismaClient } from '@prisma/client'

class DatabaseLoader {
  private client: PrismaClient | null = null

  async authenticate() {
    const adapter = {{prismaAdapter}}
    this.client = new PrismaClient({ adapter })
    await this.client.$connect()
  }

  getConnection() {
    if (!this.client) {
      throw new Error('Database connection is not initialized')
    }
    return this.client
  }

  async ping() {
    await this.getConnection().$queryRaw`SELECT 1`
  }

  async disconnect() {
    await this.client?.$disconnect()
  }
}

export const databaseLoader = new DatabaseLoader()
export const prisma = () => databaseLoader.getConnection()
