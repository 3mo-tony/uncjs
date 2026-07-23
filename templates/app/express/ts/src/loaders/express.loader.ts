import express from 'express'

import { globalErrorHandler } from '@middlewares'

export async function loadServer() {
  const app = express()
  app.use(express.json())

  const { default: appRouter } = await import('../routes')
  app.use('/api/v1', appRouter)

  app.use(globalErrorHandler)

  return {
    server: app
  }
}
