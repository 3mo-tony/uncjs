import { corsOptions, env, securityHeaders } from '@config'
import { MESSAGES } from '@constants'
import cors from '@fastify/cors'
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

  app.addHook('onRequest', async (_req, reply) => {
    reply.headers(securityHeaders)
  })
  await app.register(cors, corsOptions)

  const { systemRoutes } = await import('../system/routes')
  for (const { path, handle } of systemRoutes) {
    app.get(path, async (_req, reply) => {
      const { status, type, body, headers } = await handle()
      return reply
        .status(status)
        .headers({ 'content-type': type, ...headers })
        .send(body)
    })
  }

  const { default: appRouter } = await import('../routes')
  app.register(appRouter, { prefix: '/api/v1' })

  return {
    server: app
  }
}
