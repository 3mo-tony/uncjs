import { env } from '@config'
import { MESSAGES } from '@constants'
import { globalErrorHandler } from '@middlewares'
import Fastify from 'fastify'

import { AppError } from '@utils'

export async function loadServer() {
  const app = Fastify({
    trustProxy: (_address: string, hop: number) => hop < env.TRUST_PROXY
  })
  app.setErrorHandler(globalErrorHandler)
  app.setNotFoundHandler(async () => {
    throw new AppError(MESSAGES.REQUEST.ROUTE_NOT_FOUND, 404)
  })

  const { default: appRouter } = await import('../routes')
  app.register(appRouter, { prefix: '/api/v1' })

  return {
    server: app
  }
}
