import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { Auth, Database, Framework, Language, LoginConfig, Orm } from '../types'
import { databaseUrl } from './databases'
import { applyDirectives, Flags } from './directives'
import { appendLineIfMissing, copyDirectory } from './files'
import { registerNestModule, registerRoute } from './register'
import { getTemplatesRoot, renderTemplateFile, serviceTemplateData } from './template'

/** What the auth templates can ask for with @if. */
export function authFlags(auth: Auth, login: LoginConfig): Flags {
  const { identifiers, loginMethods, social, twoFactor } = login
  const has = (name: 'email' | 'phone') => identifiers.includes(name)
  return new Set([
    auth,
    ...(auth === 'jwt' || auth === 'passport' ? ['tokens'] : []),
    ...identifiers,
    ...(has('email') && has('phone') ? ['both'] : []),
    ...loginMethods,
    ...social,
    ...(social.length ? ['social'] : []),
    // Not to be mixed up with logging in with a code
    ...twoFactor.map((name) => (name === 'otp' ? 'otp2' : name)),
    ...(twoFactor.length ? ['twofactor'] : [])
  ])
}

export function authDependencies(
  auth: Auth,
  framework: Framework,
  login: LoginConfig
) {
  const flags = authFlags(auth, login)
  const passport = flags.has('passport')
  const local = passport && flags.has('password')
  return {
    dependencies: {
      ...(auth !== 'none' && { 'rate-limiter-flexible': '^11.9.0' }),
      ...(flags.has('email') && { nodemailer: '^10.6.10' }),
      ...(flags.has('social') && { jose: '^6.3.1' }),
      ...(flags.has('passkey') && { '@simplewebauthn/server': '^14.2.1' }),
      ...(flags.has('tokens') && { jsonwebtoken: '^9.0.3' }),
      ...(passport && { passport: '^0.7.0', 'passport-jwt': '^4.0.1' }),
      ...(local && { 'passport-local': '^1.0.0' }),
      ...(passport && framework === 'nest' && { '@nestjs/passport': '^12.0.2' })
    },
    devDependencies: {
      ...(flags.has('email') && { '@types/nodemailer': '^8.0.2' }),
      ...(flags.has('tokens') && { '@types/jsonwebtoken': '^9.0.10' }),
      ...(passport && {
        '@types/passport': '^1.0.17',
        '@types/passport-jwt': '^4.0.2'
      }),
      ...(local && { '@types/passport-local': '^1.0.38' })
    }
  }
}

/** Removes the parts of the auth templates that were not chosen. */
function applyToFiles(projectDir: string, flags: Flags): void {
  for (const entry of fs.readdirSync(projectDir, {
    recursive: true
  }) as string[]) {
    if (!/\.(ts|prisma)$/.test(entry)) continue
    const file = path.join(projectDir, entry)
    const source = fs.readFileSync(file, 'utf8')
    if (!source.includes('// @')) continue
    const result = applyDirectives(source, flags)
    if (result === undefined) fs.unlinkSync(file)
    else if (result !== source) fs.writeFileSync(file, result, 'utf8')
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
  orm: Orm,
  database: Database,
  login: LoginConfig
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

  const flags = authFlags(auth, login)
  applyToFiles(projectDir, flags)

  if (orm === 'prisma') {
    const models = path.join(projectDir, 'schema.prisma')
    fs.appendFileSync(
      path.join(projectDir, 'prisma/schema.prisma'),
      fs
        .readFileSync(models, 'utf8')
        .replace(
          /((email|credentialId) +String\??(?: +@unique))/g,
          // Text is limited to 191 characters in MySQL otherwise.
          (match, _column, name) =>
            database === 'mysql'
              ? `${match} @db.VarChar(${name === 'email' ? 254 : 500})`
              : match
        )
    )
    fs.unlinkSync(models)
  }

  registerAuth(projectDir, 'ts', framework, orm, flags)

  editFile(
    path.join(projectDir, 'tsconfig.json'),
    '"@types": [',
    '"@auth": ["./src/auth"],\n      "@types": ['
  )
  editFile(
    path.join(projectDir, 'src/config/env.ts'),
    "DATABASE_URL: process.env.DATABASE_URL || ''",
    [
      "DATABASE_URL: process.env.DATABASE_URL || ''",
      ...(flags.has('tokens')
        ? [
            "  JWT_SECRET: process.env.JWT_SECRET || ''",
            '  ACCESS_TOKEN_MINUTES: Number(process.env.ACCESS_TOKEN_MINUTES || 15)'
          ]
        : []),
      '  /** How long a login lasts. */\n  LOGIN_DAYS: Number(process.env.LOGIN_DAYS || 30)',
      '  /** Login, register and password requests allowed per address. */\n  AUTH_REQUESTS_PER_MINUTE: Number(process.env.AUTH_REQUESTS_PER_MINUTE || 10)',
      '  /** Codes sent to one address for one purpose. */\n  CODES_PER_HOUR: Number(process.env.CODES_PER_HOUR || 5)',
      "  /** Shown in messages with codes, and in authenticator apps. */\n  APP_NAME: process.env.APP_NAME || 'My app'",
      ...(flags.has('email')
        ? [
            "  /** smtp://user:password@host:587. Without it, emails are only logged. */\n  SMTP_URL: process.env.SMTP_URL || ''",
            "  MAIL_FROM: process.env.MAIL_FROM || 'no-reply@localhost'"
          ]
        : []),
      ...['google', 'apple']
        .filter((name) => flags.has(name))
        .map((name) => {
          const key = `${name.toUpperCase()}_CLIENT_ID`
          return `  /** Turns on login with ${name === 'google' ? 'Google' : 'Apple'}. Separate several ids by commas. */\n  ${key}S: (process.env.${key} || '').split(',').filter(Boolean)`
        }),
      ...(flags.has('totp')
        ? [
            "  /** Encrypts the secrets of authenticator apps. They stop working if you change it. */\n  TOTP_KEY: process.env.TOTP_KEY || ''"
          ]
        : []),
      ...(flags.has('passkey')
        ? [
            "  /** Your frontend. Passkeys only work on its domain. */\n  APP_URL: process.env.APP_URL || 'http://localhost:5173'"
          ]
        : [])
    ].join(',\n')
  )
}

/** Adds auth to the shared files that list every module. Safe to repeat. */
export function registerAuth(
  projectDir: string,
  language: Language,
  framework: Framework,
  orm: Orm,
  flags: Flags
): void {
  const addExport = (folder: string, file: string) => {
    const dir = path.join(projectDir, 'src', folder)
    const suffix = language === 'js' ? '.js' : ''
    appendLineIfMissing(
      path.join(dir, `index.${language}`),
      `export * from './${file}${suffix}'`
    )
  }
  if (orm !== 'prisma') {
    addExport('models', 'user.model')
    addExport('models', 'auth-token.model')
    if (flags.has('passkey')) addExport('models', 'passkey.model')
  }
  addExport('swagger/paths', 'auth.paths')

  if (framework === 'nest') {
    registerNestModule(projectDir, 'AuthModule', './auth/auth.module')
  } else {
    registerRoute(projectDir, language, {
      importLine: "import authRoutes from '../auth/auth.routes'",
      mountLine:
        framework === 'fastify'
          ? "app.register(authRoutes, { prefix: '/auth' })"
          : "appRouter.use('/auth', authRoutes)"
    })
  }
}

/** Writes .env.example, and a working .env unless the folder already has one. */
export function writeEnvFiles(
  targetDir: string,
  orm: Orm,
  database: Database,
  auth: Auth,
  login: LoginConfig
): void {
  const flags = authFlags(auth, login)
  const render = (secret: () => string) =>
    [
      'APP_PORT=3000',
      `DATABASE_URL=${databaseUrl(orm, database)}`,
      `TEST_DATABASE_URL=${databaseUrl(orm, database, { name: 'app_test' })}`,
      'CORS_ORIGINS=http://localhost:5173',
      ...(flags.has('tokens') ? [`JWT_SECRET=${secret()}`] : []),
      ...(auth === 'none' ? [] : [`APP_NAME="${path.basename(targetDir)}"`]),
      ...(flags.has('email') ? ['SMTP_URL=', 'MAIL_FROM=no-reply@localhost'] : []),
      ...(flags.has('google') ? ['GOOGLE_CLIENT_ID='] : []),
      ...(flags.has('apple') ? ['APPLE_CLIENT_ID='] : []),
      ...(flags.has('totp') ? [`TOTP_KEY=${secret()}`] : []),
      ...(flags.has('passkey') ? ['APP_URL=http://localhost:5173'] : []),
      ''
    ].join('\n')

  fs.writeFileSync(path.join(targetDir, '.env.example'), render(() => ''))
  const envPath = path.join(targetDir, '.env')
  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(envPath, render(() => randomBytes(32).toString('base64url')))
  }
}
