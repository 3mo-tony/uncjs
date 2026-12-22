import { env } from '@config'
import loadApp from '@loaders'

import { logger } from '@utils'

async function startServer() {
  const { server } = await loadApp()
  await new Promise<void>((resolve, reject) => {
    server.listen(env.APP_PORT, (error?: Error) =>
      error ? reject(error) : resolve()
    )
  })
  logger.info('Server is running', { port: env.APP_PORT })
}

startServer().catch((error) => {
  logger.error('The server could not start', error)
  process.exit(1)
})
