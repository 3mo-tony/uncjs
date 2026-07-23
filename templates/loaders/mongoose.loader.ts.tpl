import mongoose from 'mongoose'

class DatabaseLoader {
  async authenticate() {
    const uri = process.env.DATABASE_URL || 'mongodb://127.0.0.1:27017/app'
    await mongoose.connect(uri)
  }

  getConnection() {
    return mongoose.connection
  }
}

export const databaseLoader = new DatabaseLoader()
