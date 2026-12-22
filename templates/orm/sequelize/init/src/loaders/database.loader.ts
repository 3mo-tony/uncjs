import { Sequelize } from 'sequelize'

class DatabaseLoader {
  private connection: Sequelize | null = null

  async authenticate() {
    this.connection = new Sequelize(process.env.DATABASE_URL || '', {
      dialect: 'postgres',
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
}

export const databaseLoader = new DatabaseLoader()
