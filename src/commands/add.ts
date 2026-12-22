import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import prompts from 'prompts'

import {
  Auth,
  IDENTIFIERS,
  LOCALES,
  LOGIN_METHODS,
  LoginConfig,
  ProjectConfig,
  SECOND_FACTORS,
  SOCIAL_LOGINS
} from '../types'
import { authFlags, registerAuth } from '../utils/auth'
import { authMigration } from '../utils/auth-migration'
import { formatFiles, REGISTRIES } from '../utils/format'
import { normalizeLocales } from '../utils/locales'
import { migrationsDir, nextTimestamp } from '../utils/migrations'
import {
  runPrisma,
  runPrismaGenerate,
  writePrismaMigration
} from '../utils/prisma'
import {
  normalizeAuth,
  normalizeList,
  readProjectConfig,
  resolveLogin,
  writeProjectConfig
} from '../utils/project-config'
import { LOGIN_QUESTIONS } from '../utils/questions'
import { toJs } from '../utils/to-js'
import { installDependencies, renderProject } from './init'

interface AddOptions {
  auth?: string
  identifiers?: string
  login?: string
  social?: string
  '2fa'?: string
  locales?: string
  docker?: boolean
  eslint?: boolean
  prettier?: boolean
  husky?: boolean
  force?: boolean
}

const SCHEMA = 'prisma/schema.prisma'
const WORK_DIR = '.unc-add'
const TOOLS = ['docker', 'eslint', 'prettier', 'husky'] as const
const isRegistry = (file: string) =>
  /^src\/(routes\/index|models\/index|swagger\/paths\/index|app\.module)\.[jt]s$/.test(
    file
  )
/** Files that are not merged as text, because they are handled below. */
const isHandled = (file: string) =>
  isRegistry(file) ||
  ['package.json', '.env', '.env.example', '.uncjs.json'].includes(file)

const git = (args: string[], cwd: string) =>
  spawnSync('git', args, { cwd, encoding: 'utf8' })

function checkGit(cwd: string, force?: boolean): void {
  if (git(['--version'], cwd).status !== 0) {
    throw new Error('unc add needs git, to merge with the changes you made.')
  }
  if (!force && git(['status', '--porcelain'], cwd).stdout?.trim()) {
    throw new Error(
      'Commit your changes first, so that you can review and undo what this adds. Or use --force.'
    )
  }
}

function resolveChanges(
  config: ProjectConfig,
  options: AddOptions
): { auth: Auth; login: LoginConfig } {
  const requested = options.auth ? normalizeAuth(options.auth) : config.auth
  if (config.auth !== 'none' && requested !== config.auth) {
    throw new Error(
      `This project uses --auth ${config.auth}, which cannot be changed.`
    )
  }

  const { login } = config
  const add = <T extends string>(
    current: T[],
    option: 'identifiers' | 'login' | 'social' | '2fa',
    allowed: readonly T[]
  ) => {
    const value = options[option]
    // Undefined lets resolveLogin use the default of a new project.
    if (value === undefined) return config.auth === 'none' ? undefined : current
    return normalizeList([...current, value], allowed, `--${option}`)
  }
  return {
    auth: requested,
    login: resolveLogin(requested, {
      identifiers: add(login.identifiers, 'identifiers', IDENTIFIERS),
      loginMethods: add(login.loginMethods, 'login', LOGIN_METHODS),
      social: add(login.social, 'social', SOCIAL_LOGINS),
      twoFactor: add(login.twoFactor, '2fa', SECOND_FACTORS)
    })
  }
}

/** Relative paths with forward slashes, on Windows too. */
const listFiles = (dir: string): string[] =>
  (fs.readdirSync(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(dir, path.join(entry.parentPath, entry.name))
        .replaceAll('\\', '/')
    )

const read = (file: string) =>
  fs.existsSync(file)
    ? fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
    : undefined

/** Prisma aligns columns, so adding one long name would change every line. */
const unalign = (schema: string) =>
  schema.replace(/^( *)(.*)$/gm, (_line, indent: string, rest: string) => {
    const quote = rest.search(/["/]/)
    const end = quote === -1 ? rest.length : quote
    return indent + rest.slice(0, end).replace(/ {2,}/g, ' ') + rest.slice(end)
  })

/** What the project would look like with these options, formatted like the project. */
function render(cwd: string, name: string, config: ProjectConfig): string {
  const dir = path.join(cwd, WORK_DIR, name, path.basename(cwd))
  fs.mkdirSync(dir, { recursive: true })
  renderProject(dir, config)
  const prettierrc = path.join(cwd, '.prettierrc')
  if (config.prettier && fs.existsSync(prettierrc)) {
    fs.copyFileSync(prettierrc, path.join(dir, '.prettierrc'))
    formatFiles(cwd, ['src', 'tests'], dir)
  }
  if (config.orm === 'prisma') {
    runPrisma(cwd, ['format', '--schema', path.join(dir, SCHEMA)], true)
  }
  return dir
}

/** Three-way merge: applies what changed from base to next to the project's own files. */
function merge(cwd: string, base: string, next: string, isNewAuth: boolean) {
  const changes = new Map<string, string>()
  const conflicts: string[] = []
  const kept: string[] = []
  const temp = path.join(cwd, WORK_DIR)

  for (const file of listFiles(next)) {
    if (isHandled(file)) continue
    if (!isNewAuth && file.startsWith('src/migrations/')) continue
    const tidy = file === SCHEMA ? unalign : (text: string) => text
    const before = read(path.join(base, file))
    const after = read(path.join(next, file))!
    if (before === after) continue

    const current = read(path.join(cwd, file))
    if (current === undefined || current === before) {
      changes.set(file, after)
      continue
    }
    // Settings of a tool that you set up yourself, such as a Dockerfile
    if (before === undefined && !file.startsWith('src/')) {
      kept.push(file)
      continue
    }
    if (isNewAuth && file === SCHEMA && after.startsWith(before!)) {
      // Both sides added models at the end, which is not a conflict.
      changes.set(file, `${current.trimEnd()}\n\n${after.slice(before!.length).trimStart()}`)
      continue
    }
    const versions = [current, before ?? '', after].map((text, index) => {
      const version = path.join(temp, `version-${index}`)
      fs.writeFileSync(version, tidy(text))
      return version
    })
    const labels = ['your code', 'before', 'unc add'].flatMap((l) => ['-L', l])
    const result = git(['merge-file', '-p', ...labels, ...versions], cwd)
    if (result.status === null || result.status < 0 || result.status > 127) {
      throw new Error(`Could not merge ${file}: ${result.stderr}`)
    }
    if (result.status > 0) conflicts.push(file)
    changes.set(file, result.stdout)
  }
  return { changes, conflicts, kept }
}

/** Adds settings that are missing, and never changes the ones that are there. */
function addEnv(cwd: string, next: string, file: string): string[] {
  const target = path.join(cwd, file)
  const current = read(target) ?? ''
  const missing = read(path.join(next, file))!
    .split('\n')
    .filter((line) => {
      const [key] = line.split('=')
      return key && !new RegExp(`^\\s*${key}\\s*=`, 'm').test(current)
    })
  if (missing.length) {
    const gap = !current || current.endsWith('\n') ? '' : '\n'
    fs.writeFileSync(target, `${current}${gap}${missing.join('\n')}\n`)
  }
  return missing.map((line) => line.split('=')[0]!)
}

/** Your own versions and scripts win. */
function addPackages(cwd: string, base: string, next: string): void {
  const load = (dir: string) =>
    JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
  const [current, before, after] = [load(cwd), load(base), load(next)]
  for (const key of ['dependencies', 'devDependencies', 'imports', 'scripts']) {
    const added = Object.entries(after[key] ?? {}).filter(
      ([name]) => !(name in (before[key] ?? {})) && !(name in (current[key] ?? {}))
    )
    if (added.length) current[key] = { ...current[key], ...Object.fromEntries(added) }
  }
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  if (same(current['lint-staged'], before['lint-staged'])) {
    current['lint-staged'] = after['lint-staged']
  }
  fs.writeFileSync(
    path.join(cwd, 'package.json'),
    `${JSON.stringify(current, null, 2)}\n`
  )
}

/** Asks what to add. Only offers what the project does not have yet. */
async function askOptions(config: ProjectConfig): Promise<AddOptions> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error(
      'Say what to add, for example: unc add --social google --2fa totp. See unc add --help.'
    )
  }
  const onCancel = () => {
    throw new Error('Cancelled')
  }
  const ask = (questions: prompts.PromptObject | prompts.PromptObject[]) =>
    prompts(questions, { onCancel })

  const { login } = config
  const questions = LOGIN_QUESTIONS.map((question) => ({
    ...question,
    choices: question.choices.filter(
      ({ value }) => !(login[question.name] as string[]).includes(value)
    )
  })).filter(({ choices }) => choices.length)
  const languages = LOCALES.filter((locale) => !config.locales.includes(locale))

  const { parts } = await ask({
    type: 'multiselect',
    name: 'parts',
    message: 'What do you want to add?',
    instructions: false,
    hint: 'Space to select, Enter to continue',
    choices: [
      ...(config.auth === 'none'
        ? [{ title: 'Login and users', value: 'login' }]
        : questions.length
          ? [{ title: 'More ways to log in, or two-factor login', value: 'login' }]
          : []),
      ...(languages.length
        ? [{ title: 'Languages for error messages', value: 'locales' }]
        : []),
      ...TOOLS.filter((tool) => !config[tool]).map((tool) => ({
        title: { docker: 'Docker', eslint: 'ESLint', prettier: 'Prettier', husky: 'Husky' }[tool],
        value: tool
      }))
    ]
  })

  const options: AddOptions = Object.fromEntries(
    TOOLS.map((tool) => [tool, parts.includes(tool)])
  )
  if (parts.includes('locales')) {
    const { locales } = await ask({
      type: 'multiselect',
      name: 'locales',
      message: 'Which languages?',
      instructions: false,
      hint: 'Space to select, Enter to continue',
      choices: languages.map((value) => ({ title: value, value }))
    })
    options.locales = locales.join()
  }
  if (parts.includes('login')) {
    const isNew = config.auth === 'none'
    const answers = await ask([
      {
        type: isNew ? 'select' : null,
        name: 'auth',
        message: 'How should logins be kept?',
        choices: [
          { title: 'JWT (mobile apps and other domains)', value: 'jwt' },
          { title: 'Sessions (websites on the same domain)', value: 'session' },
          ...(config.framework === 'fastify'
            ? []
            : [{ title: 'Passport (JWT, easy to extend)', value: 'passport' }])
        ]
      },
      ...questions.map((question) => ({
        ...question,
        type: 'multiselect' as const,
        min: isNew ? question.min : 0,
        choices: question.choices.map((choice) => ({
          ...choice,
          selected: isNew && ['email', 'password'].includes(choice.value)
        }))
      }))
    ])
    const list = (name: keyof LoginConfig) => answers[name]?.join()
    Object.assign(options, {
      auth: answers.auth,
      identifiers: list('identifiers'),
      login: list('loginMethods'),
      social: list('social'),
      '2fa': list('twoFactor')
    })
  }
  return options
}

export async function addCommand(options: AddOptions): Promise<void> {
  const cwd = process.cwd()
  const config = readProjectConfig(cwd)
  const { orm, language, framework } = config
  if (!fs.existsSync(path.join(cwd, `src/schemas/query.schema.${language}`))) {
    throw new Error(
      'This project was created before unc.js 1.1.0. Create a new one with "unc init".'
    )
  }
  checkGit(cwd, options.force)
  const { force: _force, ...given } = options
  const wanted = Object.keys(given).length ? options : await askOptions(config)

  const nextConfig: ProjectConfig = {
    ...config,
    ...resolveChanges(config, wanted),
    locales: normalizeLocales([...config.locales, ...(wanted.locales ? [wanted.locales] : [])])
  }
  for (const tool of TOOLS) nextConfig[tool] = config[tool] || Boolean(wanted[tool])
  if (JSON.stringify(config) === JSON.stringify(nextConfig)) {
    console.log('Nothing to add. The project already has this.')
    return
  }

  const isNewAuth = config.auth !== nextConfig.auth
  const changesLogin = JSON.stringify(config.login) !== JSON.stringify(nextConfig.login)
  if (isNewAuth && fs.existsSync(path.join(cwd, `src/schemas/users.schema.${language}`))) {
    throw new Error(
      'This project has its own "users" module, and auth comes with a User model. Rename or remove that module first.'
    )
  }

  const flags = authFlags(nextConfig.auth, nextConfig.login)
  const previousSchema = read(path.join(cwd, SCHEMA))
  try {
    const base = render(cwd, 'base', config)
    const next = render(cwd, 'next', nextConfig)
    // Existing tables need a new migration, which is written below.
    const { changes, conflicts, kept } = merge(cwd, base, next, isNewAuth)

    for (const [file, content] of changes) {
      const target = path.join(cwd, file)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, content)
    }
    if (nextConfig.auth !== 'none') {
      registerAuth(cwd, language, framework, orm, flags)
    }
    addPackages(cwd, base, next)
    addEnv(cwd, next, '.env.example')
    const settings = addEnv(cwd, next, '.env')

    if (orm === 'sequelize' && changesLogin && !isNewAuth) {
      const dir = migrationsDir(cwd)
      const migration = authMigration(authFlags(config.auth, config.login), flags)
      if (migration) {
        const file = `${nextTimestamp(dir)}-add-login-options.${language}`
        fs.writeFileSync(
          path.join(dir, file),
          language === 'js' ? toJs(migration, dir) : migration
        )
        changes.set(`src/migrations/${file}`, migration)
      }
    }
    writeProjectConfig(nextConfig, cwd)

    installDependencies(cwd)
    // Code that never saw Prettier is left for "npm run format".
    if (config.prettier) {
      const changed = [...changes.keys()].filter(
        (file) => /\.[jt]s$/.test(file) && !conflicts.includes(file)
      )
      formatFiles(cwd, [...changed, ...REGISTRIES])
    }
    if (orm === 'prisma' && changesLogin && !conflicts.includes(SCHEMA)) {
      runPrisma(cwd, ['format'], true)
      writePrismaMigration(
        cwd,
        isNewAuth ? 'create-auth' : 'add-login-options',
        previousSchema
      )
      runPrismaGenerate(cwd)
    }

    console.log(`\nAdded or changed ${changes.size} files. Review them with: git diff`)
    for (const file of kept) {
      console.log(`Kept your own ${file}. Nothing was added to it.`)
    }
    if (conflicts.length) {
      process.exitCode = 1
      console.log('\nYou changed the same lines in these files. Search them for <<<<<<<')
      for (const file of conflicts) console.log(`  ${file}`)
      if (conflicts.includes(SCHEMA)) {
        console.log('Then run: npx prisma migrate dev --name add-login-options')
      }
    }
    console.log('\nNext steps:')
    if (settings.length) console.log(`  Check in .env: ${settings.join(', ')}`)
    if (nextConfig.prettier && !config.prettier) console.log('  npm run format')
    if (changesLogin && orm !== 'mongoose') console.log('  npm run db:migrate')
    console.log('  npm test')
  } finally {
    fs.rmSync(path.join(cwd, WORK_DIR), { recursive: true, force: true })
  }
}
