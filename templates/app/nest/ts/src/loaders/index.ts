import { databaseLoader } from './database.loader'

export default async function loaders(): Promise<void> {
  await databaseLoader.authenticate()
}

export function getDatabaseConnection() {
  return databaseLoader.getConnection()
}

export { databaseLoader }
