import fs from 'node:fs'
import path from 'node:path'

import {
  Auth,
  CLI_VERSION,
  Database,
  Framework,
  Language,
  LoginConfig,
  Orm,
  ProjectConfig
} from '../types'

const CONFIG_FILE = '.uncjs.json'

export function getConfigPath(cwd = process.cwd()): string {
  return path.join(cwd, CONFIG_FILE)
}

export function readProjectConfig(cwd = process.cwd()): ProjectConfig {
  const configPath = getConfigPath(cwd)

  if (!fs.existsSync(configPath)) {
    throw new Error(
      `Missing ${CONFIG_FILE}. Run "unc init" in this directory first.`
    )
  }

  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Partial<ProjectConfig> & {
    orm: string
  }

  return {
    version: raw.version ?? CLI_VERSION,
    language: normalizeLanguage(raw.language ?? 'ts'),
    framework: normalizeFramework(raw.framework ?? 'express'),
    orm: normalizeOrm(raw.orm),
    database:
      raw.database ?? (raw.orm === 'mongoose' ? 'mongodb' : 'postgres'),
    auth: normalizeAuth(raw.auth ?? 'none'),
    login: raw.login ?? NO_LOGIN,
    locales: raw.locales ?? ['en'],
    docker: raw.docker ?? false,
    eslint: raw.eslint ?? true,
    prettier: raw.prettier ?? true,
    husky: raw.husky ?? false
  }
}

export function writeProjectConfig(
  config: Omit<ProjectConfig, 'version'> & { version?: string },
  cwd = process.cwd()
): ProjectConfig {
  const full: ProjectConfig = {
    version: config.version ?? CLI_VERSION,
    language: config.language,
    framework: config.framework,
    orm: config.orm,
    database: config.database,
    auth: config.auth,
    login: config.login,
    locales: config.locales,
    docker: config.docker,
    eslint: config.eslint,
    prettier: config.prettier,
    husky: config.husky
  }

  fs.writeFileSync(getConfigPath(cwd), `${JSON.stringify(full, null, 2)}\n`)
  return full
}

export function resolveOrm(
  cliOrm: string | undefined,
  cwd = process.cwd()
): Orm {
  if (cliOrm) {
    return normalizeOrm(cliOrm)
  }

  return readProjectConfig(cwd).orm
}

export function normalizeOrm(value: string): Orm {
  const normalized = value.toLowerCase()

  if (
    normalized !== 'sequelize' &&
    normalized !== 'mongoose' &&
    normalized !== 'prisma'
  ) {
    throw new Error(
      `Unsupported ORM "${value}". Use "mongoose", "prisma", or "sequelize".`
    )
  }

  return normalized
}

export function normalizeLanguage(value: string): Language {
  const normalized = value.toLowerCase()
  if (normalized === 'typescript') return 'ts'
  if (normalized === 'javascript') return 'js'
  if (normalized !== 'ts' && normalized !== 'js') {
    throw new Error(`Unsupported language "${value}". Use "ts" or "js".`)
  }
  return normalized
}

export function normalizeFramework(value: string): Framework {
  const normalized = value.toLowerCase()
  if (normalized === 'nestjs') return 'nest'
  if (
    normalized !== 'express' &&
    normalized !== 'fastify' &&
    normalized !== 'nest'
  ) {
    throw new Error(
      `Unsupported framework "${value}". Use "express", "fastify", or "nest".`
    )
  }
  return normalized
}

const NO_LOGIN: LoginConfig = {
  identifiers: [],
  loginMethods: [],
  social: [],
  twoFactor: []
}

const ALIASES: Record<string, string> = {
  biometric: 'passkey',
  biometrics: 'passkey',
  passkeys: 'passkey',
  code: 'otp'
}

/** Reads "a,b" or "a b" (PowerShell turns commas into spaces). "none" is an empty list. */
export function normalizeList<T extends string>(
  value: string | readonly string[],
  allowed: readonly T[],
  option: string
): T[] {
  const requested = [value]
    .flat()
    .join(',')
    .toLowerCase()
    .split(/[\s,]+/)
    .filter((name) => name && name !== 'none')
    .map((name) => ALIASES[name] ?? name)
  const unknown = requested.find((name) => !allowed.includes(name as T))
  if (unknown) {
    throw new Error(
      `Unsupported value "${unknown}" for ${option}. Use ${allowed.map((name) => `"${name}"`).join(', ')}.`
    )
  }
  return allowed.filter((name) => requested.includes(name))
}

/** Fills in the defaults and refuses choices that cannot work together. */
export function resolveLogin(auth: Auth, login: Partial<LoginConfig>): LoginConfig {
  if (auth === 'none') {
    if (Object.values(login).some((values) => values?.length)) {
      throw new Error(
        '--identifiers, --login, --social and --2fa need --auth jwt, session or passport.'
      )
    }
    return NO_LOGIN
  }
  const resolved: LoginConfig = {
    identifiers: login.identifiers ?? ['email'],
    loginMethods: login.loginMethods ?? ['password'],
    social: login.social ?? [],
    twoFactor: login.twoFactor ?? []
  }
  const has = (name: 'email' | 'phone') => resolved.identifiers.includes(name)
  if (!has('email') && !has('phone')) {
    throw new Error(
      '--identifiers needs email or phone, because codes are sent there. Use email,username or phone,username.'
    )
  }
  if (resolved.social.length && !has('email')) {
    throw new Error(
      '--social needs email in --identifiers, because Google and Apple identify users by email.'
    )
  }
  if (!resolved.loginMethods.length) {
    throw new Error('--login needs password, otp or both.')
  }
  return resolved
}

const DATABASE_ALIASES: Record<string, Database> = {
  mongodb: 'mongodb',
  mongo: 'mongodb',
  postgres: 'postgres',
  postgresql: 'postgres',
  mysql: 'mysql',
  sqlite: 'sqlite'
}

export function normalizeDatabase(value: string): Database {
  const database = DATABASE_ALIASES[value.toLowerCase()]
  if (!database) {
    throw new Error(
      `Unsupported database "${value}". Use "postgres", "mysql", or "sqlite", or "mongodb" with Mongoose.`
    )
  }
  return database
}

export function checkDatabase(orm: Orm, database: Database): void {
  if ((orm === 'mongoose') !== (database === 'mongodb')) {
    throw new Error(
      orm === 'mongoose'
        ? 'Mongoose only works with MongoDB. Use --orm prisma or sequelize for other databases.'
        : 'MongoDB is only available with --orm mongoose.'
    )
  }
}

export function normalizeAuth(value: string): Auth {
  const normalized = value.toLowerCase()
  if (normalized === 'no') return 'none'
  if (
    normalized !== 'none' &&
    normalized !== 'jwt' &&
    normalized !== 'session' &&
    normalized !== 'passport'
  ) {
    throw new Error(
      `Unsupported auth "${value}". Use "none", "jwt", "session", or "passport".`
    )
  }
  return normalized
}

export function extForLanguage(language: Language): string {
  return language === 'ts' ? 'ts' : 'js'
}
