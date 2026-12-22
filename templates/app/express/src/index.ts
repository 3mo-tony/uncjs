import { once } from 'node:events'
import { createServer } from 'node:http'

import { env } from '@config'
import loadApp, { databaseLoader } from '@loaders'

import { logger, onShutdown } from '@utils'

async function startServer() {
  const { server } = await loadApp()
  const http = createServer(server)
  http.listen(env.APP_PORT)
  await once(http, 'listening')
  logger.info('Server is running', { port: env.APP_PORT })

  onShutdown(async () => {
    http.closeIdleConnections()
    await new Promise((resolve) => http.close(resolve))
    await databaseLoader.disconnect()
  })
}

startServer().catch((error) => {
  logger.error('The server could not start', error)
  process.exit(1)
})
