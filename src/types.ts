export type Orm = 'mongoose' | 'prisma' | 'sequelize'
export type Database = 'mongodb' | 'postgres' | 'mysql' | 'sqlite'
export type Language = 'ts' | 'js'
export type Auth = 'none' | 'jwt' | 'session' | 'passport'
export const LOCALES = ['en', 'es', 'fr', 'ar'] as const
export type Locale = (typeof LOCALES)[number]
export type Framework = 'express' | 'fastify' | 'nest'

export const IDENTIFIERS = ['email', 'phone', 'username'] as const
export const LOGIN_METHODS = ['password', 'otp'] as const
export const SOCIAL_LOGINS = ['google', 'apple'] as const
export const SECOND_FACTORS = ['otp', 'totp', 'passkey'] as const

/** How users log in. Empty lists when there is no auth. */
export interface LoginConfig {
  identifiers: (typeof IDENTIFIERS)[number][]
  loginMethods: (typeof LOGIN_METHODS)[number][]
  social: (typeof SOCIAL_LOGINS)[number][]
  twoFactor: (typeof SECOND_FACTORS)[number][]
}

export interface ProjectConfig {
  version: string
  language: Language
  framework: Framework
  orm: Orm
  database: Database
  auth: Auth
  login: LoginConfig
  locales: Locale[]
  docker: boolean
  eslint: boolean
  prettier: boolean
  husky: boolean
}

export type ScalarType =
  | 'string'
  | 'text'
  | 'number'
  | 'int'
  | 'decimal'
  | 'boolean'
  | 'date'

export interface ModuleField {
  name: string
  type: ScalarType | 'enum' | 'ref'
  list: boolean
  optional: boolean
  unique: boolean
  /** Allowed values of an enum */
  values: string[]
  /** Module that a ref points to, as the user wrote it */
  target?: string
}

export const CLI_VERSION = '1.1.1'
