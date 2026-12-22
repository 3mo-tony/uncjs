import 'reflect-metadata'

import { AllExceptionsFilter } from '@common'
import { env } from '@config'
import { GENERAL_ENDPOINTS } from '@constants'
import loaders from '@loaders'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'

import { logger } from '@utils'

async function bootstrap() {
  // Models need a database connection when they are imported, so connect first.
  await loaders()
  const { AppModule } = await import('./app.module')

  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  app.disable('x-powered-by')
  app.set('trust proxy', env.TRUST_PROXY)
  app.setGlobalPrefix(GENERAL_ENDPOINTS.BASE_URL)
  app.useGlobalFilters(new AllExceptionsFilter())
  await app.listen(env.APP_PORT)
}

bootstrap().catch((error) => {
  logger.error('The server could not start', error)
  process.exit(1)
})
