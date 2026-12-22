import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

import prompts from 'prompts'

import {
  Auth,
  Framework,
  Language,
  Locale,
  Orm,
  ProjectConfig
} from '../types'
import { authDependencies, writeAuthFiles, writeEnvFiles } from '../utils/auth'
import { copyDirectory } from '../utils/files'
import { writeOrmArtifacts, writeOrmProjectFiles } from '../utils/orm-artifacts'
import { normalizeLocales, writeLocales } from '../utils/locales'
import { runPrismaGenerate } from '../utils/prisma'
import {
  normalizeAuth,
  normalizeFramework,
  normalizeLanguage,
  normalizeOrm,
  writeProjectConfig
} from '../utils/project-config'
import { getTemplatesRoot } from '../utils/template'
import { convertProjectToJs } from '../utils/to-js'

interface InitOptions {
  yes?: boolean
  framework?: string
  auth?: string
  locales?: string
  language?: string
  orm?: string
  eslint?: boolean
  prettier?: boolean
  husky?: boolean
  force?: boolean
}

const ORM_DEPENDENCIES: Record<
  Orm,
  {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
    scripts?: Record<string, string>
  }
> = {
  mongoose: {
    dependencies: { mongoose: '^9.13.6' },
    devDependencies: {}
  },
  sequelize: {
    dependencies: {
      pg: '^8.23.1',
      'pg-hstore': '^2.3.4',
      sequelize: '^6.37.8'
    },
    devDependencies: { '@types/pg': '^8.23.1' }
  },
  prisma: {
    dependencies: { 
      '@prisma/adapter-pg': '^7.10.1',
      '@prisma/client': '^7.10.1'
     },
    devDependencies: { prisma: '^7.10.1' },
    scripts: {
      'prisma:generate': 'prisma generate',
      'prisma:migrate': 'prisma migrate dev'
    }
  }
}

const ESLINT_DEPS_TS: Record<string, string> = {
  '@eslint/js': '^10.0.1',
  '@typescript-eslint/eslint-plugin': '^8.77.0',
  '@typescript-eslint/parser': '^8.77.0',
  eslint: '^10.17.0',
  'eslint-config-prettier': '^10.2.0',
  'eslint-plugin-prettier': '^5.5.7',
  globals: '^17.15.1'
}

const ESLINT_DEPS_JS: Record<string, string> = {
  '@eslint/js': '^10.0.1',
  eslint: '^10.17.0',
  'eslint-config-prettier': '^10.2.0',
  'eslint-plugin-prettier': '^5.5.7',
  globals: '^17.15.1'
}

const PRETTIER_DEPS: Record<string, string> = {
  '@ianvs/prettier-plugin-sort-imports': '^4.7.1',
  prettier: '^3.10.3'
}

const HUSKY_DEPS: Record<string, string> = {
  husky: '^9.1.7',
  'lint-staged': '^17.7.1'
}

function readPackageJson(packageJsonPath: string) {
  return JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
}

function writePackageJson(packageJsonPath: string, packageJson: object) {
  fs.writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`)
}

function mergeDeps(
  target: Record<string, string> | undefined,
  extra: Record<string, string>
) {
  return { ...(target ?? {}), ...extra }
}

function isInteractive(options: InitOptions): boolean {
  return Boolean(process.stdin.isTTY) && !options.yes
}

async function resolveInitChoices(options: InitOptions): Promise<{
  language: Language
  framework: Framework
  orm: Orm
  auth: Auth
  locales: Locale[]
  eslint: boolean
  prettier: boolean
  husky: boolean
}> {
  const framework = options.framework
    ? normalizeFramework(options.framework)
    : undefined
  const language = options.language
    ? normalizeLanguage(options.language)
    : framework === 'nest'
      ? 'ts'
      : undefined
  const orm = options.orm ? normalizeOrm(options.orm) : undefined
  const auth = options.auth ? normalizeAuth(options.auth) : undefined
  const locales =
    options.locales === undefined ? undefined : normalizeLocales(options.locales)

  if (framework === 'nest' && language === 'js') {
    throw new Error('NestJS projects are TypeScript only. Use --language ts.')
  }

  if (framework === 'fastify' && auth === 'passport') {
    throw new Error('Passport is not available for Fastify. Use --auth jwt or session.')
  }

  // Agents and CI have no terminal to answer prompts, so fall back to the defaults below.
  const answers: prompts.Answers<string> = !isInteractive(options) ? {} : await prompts(
    [
      {
        type: framework ? null : 'select',
        name: 'framework',
        message: 'Which framework do you want to use?',
        choices: [
          { title: 'Express', value: 'express' },
          {
            title: 'Fastify',
            value: 'fastify',
            disabled: auth === 'passport'
          },
          {
            title: 'NestJS (TypeScript)',
            value: 'nest',
            disabled: language === 'js'
          }
        ],
        initial: 0
      },
      {
        type: (_previous, values) =>
          language || values.framework === 'nest' ? null : 'select',
        name: 'language',
        message: 'Which language do you want to use?',
        choices: [
          { title: 'TypeScript', value: 'ts' },
          { title: 'JavaScript', value: 'js' }
        ],
        initial: 0
      },
      {
        type: orm ? null : 'select',
        name: 'orm',
        message: 'Which ORM do you want to use?',
        choices: [
          { title: 'Mongoose (MongoDB)', value: 'mongoose' },
          { title: 'Prisma', value: 'prisma' },
          { title: 'Sequelize (PostgreSQL)', value: 'sequelize' }
        ],
        initial: 0
      },
      {
        type: auth ? null : 'select',
        name: 'auth',
        message: 'Which authentication do you want to use?',
        choices: (_previous: unknown, values: prompts.Answers<string>) => [
          { title: 'No auth', value: 'none' },
          { title: 'JWT (access and refresh tokens)', value: 'jwt' },
          { title: 'Session (cookie)', value: 'session' },
          {
            title: 'Passport (Express and NestJS)',
            value: 'passport',
            disabled: (framework ?? values.framework) === 'fastify'
          }
        ],
        initial: 0
      },
      {
        type: locales ? null : 'multiselect',
        name: 'locales',
        message: 'Error messages are in English. Add more languages?',
        choices: [
          { title: 'Spanish', value: 'es' },
          { title: 'French', value: 'fr' },
          { title: 'Arabic', value: 'ar' }
        ],
        instructions: false,
        hint: 'Space to select, Enter to continue'
      },
      {
        type: options.eslint === undefined ? 'confirm' : null,
        name: 'eslint',
        message: 'Would you like to use ESLint?',
        initial: true
      },
      {
        type: options.prettier === undefined ? 'confirm' : null,
        name: 'prettier',
        message: 'Would you like to use Prettier?',
        initial: true
      },
      {
        type: options.husky === undefined ? 'confirm' : null,
        name: 'husky',
        message: 'Would you like to use Husky?',
        initial: false
      }
    ],
    {
      onCancel: () => {
        throw new Error('Init cancelled.')
      }
    }
  )

  return {
    language: language ?? answers.language ?? 'ts',
    framework: framework ?? answers.framework ?? 'express',
    orm: orm ?? answers.orm ?? 'mongoose',
    auth: auth ?? answers.auth ?? 'none',
    locales: locales ?? normalizeLocales(answers.locales ?? []),
    eslint: options.eslint ?? answers.eslint ?? true,
    prettier: options.prettier ?? answers.prettier ?? true,
    husky: options.husky ?? answers.husky ?? false
  }
}

function applyTooling(
  targetDir: string,
  language: Language,
  eslint: boolean,
  prettier: boolean,
  husky: boolean
) {
  const templatesRoot = getTemplatesRoot()
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = readPackageJson(packageJsonPath)
  const ext = language === 'ts' ? 'ts' : 'js'

  packageJson.devDependencies = packageJson.devDependencies ?? {}
  packageJson.scripts = packageJson.scripts ?? {}

  if (eslint) {
    // The config is CommonJS, so ES module (JavaScript) projects need .cjs
    fs.copyFileSync(
      path.join(templatesRoot, 'tooling', 'eslint', language, 'eslint.config.js'),
      path.join(targetDir, `eslint.config.${language === 'js' ? 'cjs' : 'js'}`)
    )
    packageJson.devDependencies = mergeDeps(
      packageJson.devDependencies,
      language === 'ts' ? ESLINT_DEPS_TS : ESLINT_DEPS_JS
    )
    packageJson.scripts.lint = `eslint .`
    packageJson.scripts['lint:fix'] = `eslint . --fix`
  }

  if (prettier) {
    const prettierFile = path.join(
      templatesRoot,
      'tooling',
      'prettier',
      '.prettierrc'
    )
    if (fs.existsSync(prettierFile)) {
      fs.copyFileSync(prettierFile, path.join(targetDir, '.prettierrc'))
    }
    packageJson.devDependencies = mergeDeps(
      packageJson.devDependencies,
      PRETTIER_DEPS
    )
    packageJson.scripts.format = `prettier --write "**/*.{${ext},js,json,md}"`
  }

  if (husky) {
    packageJson.devDependencies = mergeDeps(
      packageJson.devDependencies,
      HUSKY_DEPS
    )
    packageJson.scripts.prepare = 'husky'
    const lintStaged: Record<string, string[]> = {}
    if (eslint) {
      lintStaged[`*.${ext}`] = [`eslint --fix`]
    }
    if (prettier) {
      const key = `*.{${ext},json,md}`
      lintStaged[key] = [...(lintStaged[key] ?? []), 'prettier --write']
    }
    packageJson['lint-staged'] = lintStaged

    const huskyDir = path.join(targetDir, '.husky')
    fs.mkdirSync(huskyDir, { recursive: true })
    const preCommitSrc = path.join(
      templatesRoot,
      'tooling',
      'husky',
      'pre-commit'
    )
    const preCommitDest = path.join(huskyDir, 'pre-commit')
    if (fs.existsSync(preCommitSrc)) {
      fs.copyFileSync(preCommitSrc, preCommitDest)
    } else {
      fs.writeFileSync(
        preCommitDest,
        `#!/usr/bin/env sh\n. "$(dirname -- "$0")/_/husky.sh"\nnpx lint-staged\n`
      )
    }
  }

  writePackageJson(packageJsonPath, packageJson)
}

function applyFeatureDeps(
  targetDir: string,
  framework: Framework,
  orm: Orm,
  auth: Auth,
  language: Language,
  projectName: string
) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = readPackageJson(packageJsonPath)
  packageJson.name = projectName

  const ormDeps = ORM_DEPENDENCIES[orm]
  const authDeps = authDependencies(auth, framework)

  packageJson.dependencies = mergeDeps(
    packageJson.dependencies,
    { ...ormDeps.dependencies, ...authDeps.dependencies }
  )
  packageJson.devDependencies = mergeDeps(
    packageJson.devDependencies,
    { ...ormDeps.devDependencies, ...authDeps.devDependencies }
  )

  if (language === 'js') {
    for (const name of Object.keys(packageJson.devDependencies)) {
      if (name.startsWith('@types/')) delete packageJson.devDependencies[name]
    }
  }

  if (ORM_DEPENDENCIES[orm].scripts) {
    packageJson.scripts = {
      ...packageJson.scripts,
      ...ORM_DEPENDENCIES[orm].scripts
    }
  }

  writePackageJson(packageJsonPath, packageJson)
}

function installDependencies(targetDir: string, orm: Orm): boolean {
  console.log('\nInstalling dependencies...')
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const result = spawnSync(npm, ['install'], {
    cwd: targetDir,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  })

  if (result.status !== 0) {
    console.warn(
      '\nWarning: npm install failed. Run it manually in the project folder.'
    )
    return false
  }

  if (orm === 'prisma') {
    runPrismaGenerate(targetDir)
  }

  return true
}

export async function initCommand(name: string, options: InitOptions) {
  const choices = await resolveInitChoices(options)
  const targetDir = path.resolve(process.cwd(), name || '.')

  if (
    fs.existsSync(targetDir) &&
    fs.readdirSync(targetDir).length > 0 &&
    !options.force
  ) {
    if (!isInteractive(options)) {
      console.error(
        `Directory "${targetDir}" is not empty. Use --force to initialize anyway.`
      )
      process.exitCode = 1
      return
    }

    const answer = await prompts({
      type: 'confirm',
      name: 'continue',
      message: `Directory "${targetDir}" is not empty. Continue anyway?`,
      initial: false
    })

    if (!answer.continue) {
      console.log('Cancelled.')
      return
    }
  }

  // Built in a temp folder so converting to JavaScript never touches the user's own files.
  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uncjs-'))
  try {
    const appTemplates = path.join(getTemplatesRoot(), 'app')
    copyDirectory(path.join(appTemplates, 'shared'), stagingDir)
    copyDirectory(path.join(appTemplates, choices.framework), stagingDir)
    // npm strips .gitignore from published packages, so the template ships without the dot.
    fs.renameSync(
      path.join(stagingDir, 'gitignore'),
      path.join(stagingDir, '.gitignore')
    )
    writeOrmProjectFiles(stagingDir, choices.orm)
    writeOrmArtifacts(stagingDir, choices.orm, 'ts')
    writeAuthFiles(
      stagingDir,
      choices.auth,
      choices.framework,
      choices.orm
    )
    writeLocales(stagingDir, choices.locales, 'ts')
    if (choices.language === 'js') {
      convertProjectToJs(stagingDir)
    }
    copyDirectory(stagingDir, targetDir)
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true })
  }

  applyFeatureDeps(
    targetDir,
    choices.framework,
    choices.orm,
    choices.auth,
    choices.language,
    path.basename(targetDir)
  )
  applyTooling(
    targetDir,
    choices.language,
    choices.eslint,
    choices.prettier,
    choices.husky
  )
  writeEnvFiles(targetDir, choices.orm, choices.auth)
  const config: Omit<ProjectConfig, 'version'> = {
    language: choices.language,
    framework: choices.framework,
    orm: choices.orm,
    auth: choices.auth,
    locales: choices.locales,
    eslint: choices.eslint,
    prettier: choices.prettier,
    husky: choices.husky
  }
  writeProjectConfig(config, targetDir)

  const installed = installDependencies(targetDir, choices.orm)

  const cdName = name === '.' ? path.basename(targetDir) : name
  console.log(
    `\nCreated ${choices.framework}/${choices.language}/${choices.orm} app at ${targetDir}`
  )
  console.log('\nNext steps:')
  console.log(`  cd ${cdName}`)
  console.log('  Set DATABASE_URL in .env')
  if (!installed) {
    console.log('  npm install')
    if (choices.orm === 'prisma') {
      console.log('  npx prisma generate')
    }
  }
  if (choices.auth !== 'none' && choices.orm === 'prisma') {
    console.log('  npx prisma migrate dev')
  }
  if (choices.auth !== 'none' && choices.orm === 'sequelize') {
    console.log('  Create the auth tables with migrations/001-auth.sql')
  }
  console.log('  unc generate module events --fields name:string')
  console.log('  npm run dev')
}
