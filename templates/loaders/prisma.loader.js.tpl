const { PrismaClient } = require('@prisma/client')

class DatabaseLoader {
  constructor() {
    this.client = null
  }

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

const databaseLoader = new DatabaseLoader()
module.exports = {
  databaseLoader,
  prisma: () => databaseLoader.getConnection()
}
