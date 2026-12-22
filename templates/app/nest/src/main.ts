import 'reflect-metadata'

import { AllExceptionsFilter } from '@common'
import { corsOptions, env, securityHeaders } from '@config'
import { GENERAL_ENDPOINTS } from '@constants'
import loaders, { databaseLoader } from '@loaders'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import type { NextFunction, Request, Response } from 'express'

import { logger, onShutdown } from '@utils'

async function bootstrap() {
  // Models need a database connection when they are imported, so connect first.
  await loaders()
  const { AppModule } = await import('./app.module')

  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  app.disable('x-powered-by')
  app.set('trust proxy', env.TRUST_PROXY)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.set(securityHeaders)
    next()
  })
  app.enableCors(corsOptions)

  const { systemRoutes } = await import('./system/routes')
  const server = app.getHttpAdapter().getInstance()
  for (const { path, handle } of systemRoutes) {
    server.get(path, async (_req: Request, res: Response) => {
      const { status, type, body, headers } = await handle()
      res.status(status).set({ 'Content-Type': type, ...headers }).send(body)
    })
  }

  app.setGlobalPrefix(GENERAL_ENDPOINTS.BASE_URL)
  app.useGlobalFilters(new AllExceptionsFilter())
  await app.listen(env.APP_PORT)
  onShutdown(async () => {
    await app.close()
    await databaseLoader.disconnect()
  })
}

bootstrap().catch((error) => {
  logger.error('The server could not start', error)
  process.exit(1)
})
