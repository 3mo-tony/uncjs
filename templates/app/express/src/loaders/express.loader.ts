import { corsOptions, env, securityHeaders } from '@config'
import { MESSAGES } from '@constants'
import { globalErrorHandler } from '@middlewares'
import cors from 'cors'
import express from 'express'

import { AppError } from '@utils'

export async function loadServer() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', env.TRUST_PROXY)
  app.use((_req, res, next) => {
    res.set(securityHeaders)
    next()
  })
  app.use(cors(corsOptions))
  app.use(express.json())

  const { systemRoutes } = await import('../system/routes')
  for (const { path, handle } of systemRoutes) {
    app.get(path, async (_req, res) => {
      const { status, type, body, headers } = await handle()
      res.status(status).set({ 'Content-Type': type, ...headers }).send(body)
    })
  }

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
