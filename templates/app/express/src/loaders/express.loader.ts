import { env } from '@config'
import { MESSAGES } from '@constants'
import { globalErrorHandler } from '@middlewares'
import express from 'express'

import { AppError } from '@utils'

export async function loadServer() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', env.TRUST_PROXY)
  app.use(express.json())

  const { default: appRouter } = await import('../routes')
  app.use('/api/v1', appRouter)

  app.use(() => {
    throw new AppError(MESSAGES.REQUEST.ROUTE_NOT_FOUND, 404)
  })
  app.use(globalErrorHandler)

  return {
    server: app
  }
}
