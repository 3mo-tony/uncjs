export type Orm = 'mongoose' | 'prisma' | 'sequelize'
export type Language = 'ts' | 'js'
export type Auth = 'none' | 'jwt' | 'session' | 'passport'
export const LOCALES = ['en', 'es', 'fr', 'ar'] as const
export type Locale = (typeof LOCALES)[number]
export type Framework = 'express' | 'fastify' | 'nest'

export interface ProjectConfig {
  version: string
  language: Language
  framework: Framework
  orm: Orm
  auth: Auth
  locales: Locale[]
  eslint: boolean
  prettier: boolean
  husky: boolean
}

export type FieldType = 'string' | 'number' | 'boolean' | 'date'

export interface ModuleField {
  name: string
  type: FieldType
  optional?: boolean
}

export const CLI_VERSION = '1.1.0'
