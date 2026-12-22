import { logger } from '@utils'

import { databaseLoader } from './database.loader'
import { loadServer } from './fastify.loader'

export default async function loaders() {
  await databaseLoader.authenticate()

  try {
    const { defineAssociations } = await import('../models/associations')
    defineAssociations()
  } catch (error) {
    logger.error('Error loading models', { message: (error as Error).message })
  }

  return loadServer()
}

export function getDatabaseConnection() {
  return databaseLoader.getConnection()
}

export { databaseLoader }
