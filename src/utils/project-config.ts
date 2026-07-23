import fs from 'node:fs'
import path from 'node:path'

import {
  CLI_VERSION,
  Framework,
  Language,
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

  // Nest remains readable for older scaffolds; new inits are Express-only.
  const frameworkRaw = (raw.framework ?? 'express').toLowerCase()
  const framework: Framework =
    frameworkRaw === 'nest' || frameworkRaw === 'nestjs'
      ? 'nest'
      : normalizeFramework(frameworkRaw)

  return {
    version: raw.version ?? CLI_VERSION,
    language: normalizeLanguage(raw.language ?? 'ts'),
    framework,
    orm: normalizeOrm(raw.orm),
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
  if (normalized === 'nestjs' || normalized === 'nest') {
    throw new Error(
      'NestJS is not available yet. Use "express" for now.'
    )
  }
  if (normalized !== 'express') {
    throw new Error(`Unsupported framework "${value}". Use "express".`)
  }
  return normalized
}

export function extForLanguage(language: Language): string {
  return language === 'ts' ? 'ts' : 'js'
}
