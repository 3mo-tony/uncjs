import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

import prompts from 'prompts'

import {
  Auth,
  Database,
  Framework,
  IDENTIFIERS,
  Language,
  Locale,
  LOGIN_METHODS,
  LoginConfig,
  Orm,
  ProjectConfig,
  SECOND_FACTORS,
  SOCIAL_LOGINS
} from '../types'
import { authDependencies, writeAuthFiles, writeEnvFiles } from '../utils/auth'
import {
  databaseDependencies,
  databaseScripts
} from '../utils/databases'
import { writeDockerFiles } from '../utils/docker'
import { copyDirectory } from '../utils/files'
import { formatFiles } from '../utils/format'
import { writeOrmArtifacts, writeOrmProjectFiles } from '../utils/orm-artifacts'
import { normalizeLocales, writeLocales } from '../utils/locales'
import { runPrismaGenerate, writePrismaMigration } from '../utils/prisma'
import {
  checkDatabase,
  normalizeAuth,
  normalizeDatabase,
  normalizeFramework,
  normalizeLanguage,
  normalizeList,
  normalizeOrm,
  resolveLogin,
  writeProjectConfig
} from '../utils/project-config'
import { LOGIN_QUESTIONS } from '../utils/questions'
import { getTemplatesRoot } from '../utils/template'
import { writeTestHelper } from '../utils/tests'
import { convertProjectToJs } from '../utils/to-js'

interface InitOptions {
  yes?: boolean
  framework?: string
  auth?: string
  identifiers?: string
  login?: string
  social?: string
  '2fa'?: string
  locales?: string
  language?: string
  orm?: string
  database?: string
  docker?: boolean
  eslint?: boolean
  prettier?: boolean
  husky?: boolean
  force?: boolean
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

type Choices = Omit<ProjectConfig, 'version'>

async function resolveInitChoices(options: InitOptions): Promise<Choices> {
  const framework = options.framework
    ? normalizeFramework(options.framework)
    : undefined
  const language = options.language
    ? normalizeLanguage(options.language)
    : framework === 'nest'
      ? 'ts'
      : undefined
  const orm = options.orm ? normalizeOrm(options.orm) : undefined
  const database = options.database
    ? normalizeDatabase(options.database)
    : undefined
  if (orm && database) checkDatabase(orm, database)
  const auth = options.auth ? normalizeAuth(options.auth) : undefined
  const read = <T extends string>(
    option: 'identifiers' | 'login' | 'social' | '2fa',
    allowed: readonly T[]
  ) =>
    options[option] === undefined
      ? undefined
      : normalizeList(options[option], allowed, `--${option}`)
  const chosenLogin = {
    identifiers: read('identifiers', IDENTIFIERS),
    loginMethods: read('login', LOGIN_METHODS),
    social: read('social', SOCIAL_LOGINS),
    twoFactor: read('2fa', SECOND_FACTORS)
  }
  // Fail before asking anything.
  if (auth) resolveLogin(auth, chosenLogin)
  const locales =
    options.locales === undefined ? undefined : normalizeLocales(options.locales)

  if (framework === 'nest' && language === 'js') {
    throw new Error('NestJS projects are TypeScript only. Use --language ts.')
  }

  if (framework === 'fastify' && auth === 'passport') {
    throw new Error('Passport is not available for Fastify. Use --auth jwt or session.')
  }

  const askLogin =
    (name: keyof LoginConfig) =>
    (_previous: unknown, values: prompts.Answers<string>) =>
      chosenLogin[name] || (auth ?? values.auth) === 'none'
        ? null
        : ('multiselect' as const)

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
          { title: 'Prisma (PostgreSQL, MySQL, SQLite)', value: 'prisma' },
          { title: 'Sequelize (PostgreSQL, MySQL, SQLite)', value: 'sequelize' }
        ],
        initial: 0
      },
      {
        type: (_previous, values) =>
          database || (orm ?? values.orm) === 'mongoose' ? null : 'select',
        name: 'database',
        message: 'Which database do you want to use?',
        choices: [
          { title: 'PostgreSQL', value: 'postgres' },
          { title: 'MySQL', value: 'mysql' },
          { title: 'SQLite (a file, nothing to install)', value: 'sqlite' }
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
      ...LOGIN_QUESTIONS.map((question) => ({
        ...question,
        // Email and password are the usual choice.
        choices: question.choices.map((choice) => ({
          ...choice,
          selected: ['email', 'password'].includes(choice.value)
        })),
        type: askLogin(question.name)
      })),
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
        type: options.docker === undefined ? 'confirm' : null,
        name: 'docker',
        message: 'Would you like to use Docker?',
        initial: true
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

  const chosenOrm: Orm =
    orm ??
    answers.orm ??
    // A database other than MongoDB rules out the default ORM.
    (database && database !== 'mongodb' ? 'prisma' : 'mongoose')
  const chosenDatabase: Database =
    database ??
    answers.database ??
    (chosenOrm === 'mongoose' ? 'mongodb' : 'postgres')
  checkDatabase(chosenOrm, chosenDatabase)
  const chosenAuth: Auth = auth ?? answers.auth ?? 'none'

  return {
    language: language ?? answers.language ?? 'ts',
    framework: framework ?? answers.framework ?? 'express',
    orm: chosenOrm,
    database: chosenDatabase,
    docker: options.docker ?? answers.docker ?? true,
    auth: chosenAuth,
    login: resolveLogin(chosenAuth, {
      identifiers: chosenLogin.identifiers ?? answers.identifiers,
      loginMethods: chosenLogin.loginMethods ?? answers.loginMethods,
      social: chosenLogin.social ?? answers.social,
      twoFactor: chosenLogin.twoFactor ?? answers.twoFactor
    }),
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
    // Husky is not installed in production, where this must not fail.
    packageJson.scripts.prepare = 'husky || exit 0'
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
    fs.copyFileSync(
      path.join(templatesRoot, 'tooling/husky/pre-commit'),
      path.join(huskyDir, 'pre-commit')
    )
  }

  writePackageJson(packageJsonPath, packageJson)
}

function applyFeatureDeps(
  targetDir: string,
  framework: Framework,
  orm: Orm,
  database: Database,
  auth: Auth,
  login: LoginConfig,
  language: Language,
  projectName: string
) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = readPackageJson(packageJsonPath)
  // npm refuses names with capitals, spaces and most symbols.
  packageJson.name =
    projectName
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^[._-]+|-+$/g, '') || 'app'

  const ormDeps = databaseDependencies(orm, database)
  const authDeps = authDependencies(auth, framework, login)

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

  Object.assign(packageJson.scripts, databaseScripts(orm, language))
  // These packages ask for versions with known vulnerabilities.
  if (orm === 'sequelize') {
    packageJson.overrides = {
      sequelize: { uuid: '^11.1.1' },
      ...(database === 'sqlite' && { tar: '^8.1.12' })
    }
  } else if (orm === 'prisma') {
    packageJson.overrides = { effect: '^3.22.1', mysql2: '^3.27.0' }
  }

  writePackageJson(packageJsonPath, packageJson)
}

export function installDependencies(targetDir: string): boolean {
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

  return true
}

/** Everything that comes from the templates, before dependencies and settings are added. */
function renderSources(stagingDir: string, choices: Choices): void {
  const appTemplates = path.join(getTemplatesRoot(), 'app')
  copyDirectory(path.join(appTemplates, 'shared'), stagingDir)
  copyDirectory(path.join(appTemplates, choices.framework), stagingDir)
  // npm strips .gitignore from published packages, so the template ships without the dot.
  fs.renameSync(
    path.join(stagingDir, 'gitignore'),
    path.join(stagingDir, '.gitignore')
  )
  writeOrmProjectFiles(stagingDir, choices.orm, choices.database)
  writeOrmArtifacts(stagingDir, choices.orm, 'ts')
  writeAuthFiles(
    stagingDir,
    choices.auth,
    choices.framework,
    choices.orm,
    choices.database,
    choices.login
  )
  writeTestHelper(stagingDir, choices)
  writeLocales(stagingDir, choices.locales, 'ts')
  if (choices.language === 'js') {
    convertProjectToJs(stagingDir)
  }
}

function writeSettings(targetDir: string, choices: Choices): void {
  applyFeatureDeps(
    targetDir,
    choices.framework,
    choices.orm,
    choices.database,
    choices.auth,
    choices.login,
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
  writeEnvFiles(
    targetDir,
    choices.orm,
    choices.database,
    choices.auth,
    choices.login
  )
  if (choices.docker) writeDockerFiles(targetDir, choices)
}

/** A whole new project in an empty folder, without installing anything. */
export function renderProject(dir: string, choices: Choices): void {
  renderSources(dir, choices)
  writeSettings(dir, choices)
}

export async function createCommand(
  name: string | undefined,
  options: InitOptions
) {
  if (!name && isInteractive(options)) {
    const answer = await prompts({
      type: 'text',
      name: 'name',
      message: 'What is your project called?',
      initial: 'my-api'
    })
    if (answer.name === undefined) throw new Error('Init cancelled.')
    name = answer.name.trim()
  }
  await initCommand(name || 'my-api', options)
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
    renderSources(stagingDir, choices)
    copyDirectory(stagingDir, targetDir)
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true })
  }

  writeSettings(targetDir, choices)
  const config: Omit<ProjectConfig, 'version'> = {
    language: choices.language,
    framework: choices.framework,
    orm: choices.orm,
    database: choices.database,
    auth: choices.auth,
    login: choices.login,
    locales: choices.locales,
    docker: choices.docker,
    eslint: choices.eslint,
    prettier: choices.prettier,
    husky: choices.husky
  }
  writeProjectConfig(config, targetDir)

  const installed = installDependencies(targetDir)
  if (installed && choices.orm === 'prisma') {
    if (choices.auth !== 'none') writePrismaMigration(targetDir, 'create-auth')
    runPrismaGenerate(targetDir)
  }
  if (choices.prettier) {
    formatFiles(targetDir, ['src', 'tests', 'prisma.config.ts'])
  }

  console.log(
    `\nCreated ${choices.framework}/${choices.language}/${choices.orm}/${choices.database} app at ${targetDir}`
  )
  console.log('\nNext steps:')
  if (targetDir !== process.cwd()) {
    console.log(`  cd ${name.includes(' ') ? `"${name}"` : name}`)
  }
  if (!installed) {
    console.log('  npm install')
    if (choices.orm === 'prisma') {
      if (choices.auth !== 'none') {
        console.log('  npx prisma migrate dev --name create-auth')
      }
      console.log('  npx prisma generate')
    }
  }
  if (choices.database !== 'sqlite') {
    console.log(
      choices.docker
        ? '  docker compose up -d --wait db   (or set DATABASE_URL in .env)'
        : '  Set DATABASE_URL in .env'
    )
  }
  // npx also works for people who never installed the "unc" command.
  console.log(
    '  npx @3mo.tony/unc.js generate module events --fields "name:string,startsAt:date"'
  )
  if (choices.orm !== 'mongoose') console.log('  npm run db:migrate')
  console.log('  npm run dev               (API docs at /docs)')
}
