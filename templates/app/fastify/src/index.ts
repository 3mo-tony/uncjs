import { env } from '@config'
import loadApp from '@loaders'

import { logger } from '@utils'

async function startServer() {
  const { server } = await loadApp()
  await server.listen({ port: env.APP_PORT, host: '0.0.0.0' })
  logger.info('Server is running', { port: env.APP_PORT })
}

startServer().catch((error) => {
  logger.error('The server could not start', error)
  process.exit(1)
})
