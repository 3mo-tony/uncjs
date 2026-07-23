export type Orm = 'mongoose' | 'prisma' | 'sequelize'
export type Language = 'ts' | 'js'
export type Framework = 'express' | 'nest'

export interface ProjectConfig {
  version: string
  language: Language
  framework: Framework
  orm: Orm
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

export const CLI_VERSION = '1.0.2'
