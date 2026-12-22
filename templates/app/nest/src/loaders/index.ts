import { databaseLoader } from './database.loader'

export default async function loaders(): Promise<void> {
  await databaseLoader.authenticate()

  const { defineAssociations } = await import('../models/associations')
  defineAssociations()
}

export function getDatabaseConnection() {
  return databaseLoader.getConnection()
}

export { databaseLoader }
