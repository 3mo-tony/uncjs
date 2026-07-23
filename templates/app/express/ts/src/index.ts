import { env } from '@config'
import loadApp from '@loaders'

import { logger } from '@utils'

async function startServer() {
  const { server } = await loadApp()
  server.listen(env.APP_PORT, () => {
    logger.info('Server is running', { port: env.APP_PORT })
  })
}

startServer()
