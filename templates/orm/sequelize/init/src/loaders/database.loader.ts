import { env } from '@config'
import { Sequelize } from 'sequelize'

class DatabaseLoader {
  private connection: Sequelize | null = null

  async authenticate() {
    this.connection = new Sequelize(env.DATABASE_URL, {
      dialect: '{{sequelizeDialect}}',
      logging: false
    })

    await this.connection.authenticate()
  }

  getConnection() {
    if (!this.connection) {
      throw new Error('Database connection is not initialized')
    }

    return this.connection
  }

  async ping() {
    await this.getConnection().authenticate()
  }

  async disconnect() {
    await this.connection?.close()
  }
}

export const databaseLoader = new DatabaseLoader()
