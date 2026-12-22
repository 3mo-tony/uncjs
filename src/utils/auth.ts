import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { Auth, Framework, Orm } from '../types'
import { appendLineIfMissing, copyDirectory } from './files'
import { registerNestModule, registerRoute } from './register'
import { getTemplatesRoot, renderTemplateFile, serviceTemplateData } from './template'

const PASSPORT_DEPENDENCIES = {
  dependencies: {
    passport: '^0.7.0',
    'passport-jwt': '^4.0.1',
    'passport-local': '^1.0.0'
  },
  devDependencies: {
    '@types/passport': '^1.0.17',
    '@types/passport-jwt': '^4.0.2',
    '@types/passport-local': '^1.0.38'
  }
}

export function authDependencies(auth: Auth, framework: Framework) {
  const usesJwt = auth === 'jwt' || auth === 'passport'
  const passport = auth === 'passport' ? PASSPORT_DEPENDENCIES : undefined
  return {
    dependencies: {
      ...(auth !== 'none' && {
        nodemailer: '^10.6.10',
        'rate-limiter-flexible': '^11.9.0'
      }),
      ...(usesJwt && { jsonwebtoken: '^9.0.3' }),
      ...passport?.dependencies,
      ...(passport && framework === 'nest' && { '@nestjs/passport': '^12.0.2' })
    },
    devDependencies: {
      ...(auth !== 'none' && { '@types/nodemailer': '^8.0.2' }),
      ...(usesJwt && { '@types/jsonwebtoken': '^9.0.10' }),
      ...passport?.devDependencies
    }
  }
}

function editFile(filePath: string, search: string, replacement: string) {
  const content = fs.readFileSync(filePath, 'utf8')
  if (!content.includes(search)) {
    throw new Error(`Template changed: "${search}" not found in ${filePath}`)
  }
  fs.writeFileSync(filePath, content.replace(search, () => replacement), 'utf8')
}

/** Adds the auth feature to a freshly copied TypeScript project. */
export function writeAuthFiles(
  projectDir: string,
  auth: Auth,
  framework: Framework,
  orm: Orm
): void {
  if (auth === 'none') return

  const templates = path.join(getTemplatesRoot(), 'auth')
  // Passport issues the same tokens as jwt. Later folders replace earlier files.
  const folders = [
    'shared',
    auth === 'session' ? 'session' : 'jwt',
    `orm/${orm}`,
    `${framework}/common`,
    `${framework}/${auth}`
  ]
  for (const folder of folders) {
    const source = path.join(templates, folder)
    if (fs.existsSync(source)) copyDirectory(source, projectDir)
  }

  const authDir = path.join(projectDir, 'src/auth')
  const serviceTemplate = path.join(authDir, 'auth.service.ts.tpl')
  fs.writeFileSync(
    path.join(authDir, 'auth.service.ts'),
    renderTemplateFile(
      serviceTemplate,
      serviceTemplateData(framework, 'Auth', 'auth')
    )
  )
  fs.unlinkSync(serviceTemplate)
  if (auth === 'passport') fs.unlinkSync(path.join(authDir, 'authenticate.ts'))

  if (orm === 'prisma') {
    const models = path.join(projectDir, 'schema.prisma')
    fs.appendFileSync(
      path.join(projectDir, 'prisma/schema.prisma'),
      fs.readFileSync(models, 'utf8')
    )
    fs.unlinkSync(models)
  } else {
    const modelsIndex = path.join(projectDir, 'src/models/index.ts')
    appendLineIfMissing(modelsIndex, "export * from './user.model'")
    appendLineIfMissing(modelsIndex, "export * from './auth-token.model'")
  }

  editFile(
    path.join(projectDir, 'tsconfig.json'),
    '"@types": [',
    '"@auth": ["./src/auth"],\n      "@types": ['
  )
  const usesJwt = auth !== 'session'
  editFile(
    path.join(projectDir, 'src/config/env.ts'),
    "DATABASE_URL: process.env.DATABASE_URL || ''",
    [
      "DATABASE_URL: process.env.DATABASE_URL || ''",
      ...(usesJwt
        ? [
            "  JWT_SECRET: process.env.JWT_SECRET || ''",
            '  ACCESS_TOKEN_MINUTES: Number(process.env.ACCESS_TOKEN_MINUTES || 15)'
          ]
        : []),
      '  /** How long a login lasts. */\n  LOGIN_DAYS: Number(process.env.LOGIN_DAYS || 30)',
      '  /** Login, register and password requests allowed per address. */\n  AUTH_REQUESTS_PER_MINUTE: Number(process.env.AUTH_REQUESTS_PER_MINUTE || 10)',
      "  /** Your frontend. Links in emails open here. */\n  APP_URL: process.env.APP_URL || 'http://localhost:5173'",
      "  /** smtp://user:password@host:587. Without it, emails are only logged. */\n  SMTP_URL: process.env.SMTP_URL || ''",
      "  MAIL_FROM: process.env.MAIL_FROM || 'no-reply@localhost'"
    ].join(',\n')
  )

  if (framework === 'nest') {
    registerNestModule(projectDir, 'AuthModule', './auth/auth.module')
  } else {
    registerRoute(projectDir, 'ts', {
      importLine: "import authRoutes from '../auth/auth.routes'",
      mountLine:
        framework === 'fastify'
          ? "app.register(authRoutes, { prefix: '/auth' })"
          : "appRouter.use('/auth', authRoutes)"
    })
  }
}

const DATABASE_URLS: Record<Orm, string> = {
  mongoose: 'mongodb://127.0.0.1:27017/app',
  prisma: 'postgresql://postgres:postgres@localhost:5432/app',
  sequelize: 'postgresql://postgres:postgres@localhost:5432/app'
}

/** Writes .env.example, and a working .env unless the folder already has one. */
export function writeEnvFiles(targetDir: string, orm: Orm, auth: Auth): void {
  const render = (secret: string) =>
    [
      'APP_PORT=3000',
      `DATABASE_URL=${DATABASE_URLS[orm]}`,
      ...(auth === 'jwt' || auth === 'passport' ? [`JWT_SECRET=${secret}`] : []),
      ...(auth === 'none'
        ? []
        : [
            'APP_URL=http://localhost:5173',
            'SMTP_URL=',
            'MAIL_FROM=no-reply@localhost'
          ]),
      ''
    ].join('\n')

  fs.writeFileSync(path.join(targetDir, '.env.example'), render(''))
  const envPath = path.join(targetDir, '.env')
  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(envPath, render(randomBytes(32).toString('base64url')))
  }
}
