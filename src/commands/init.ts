import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

import prompts from 'prompts'

import {
  Framework,
  Language,
  Orm,
  ProjectConfig
} from '../types'
import { copyDirectory } from '../utils/files'
import { writeOrmArtifacts } from '../utils/orm-artifacts'
import {
  extForLanguage,
  normalizeLanguage,
  normalizeOrm,
  writeProjectConfig
} from '../utils/project-config'
import { getTemplatesRoot, writeFromTemplate } from '../utils/template'

interface InitOptions {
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
    dependencies: { mongoose: '^8.18.0' },
    devDependencies: {}
  },
  sequelize: {
    dependencies: {
      pg: '^8.16.3',
      'pg-hstore': '^2.3.4',
      sequelize: '^6.37.8'
    },
    devDependencies: { '@types/pg': '^8.15.5' }
  },
  prisma: {
    dependencies: { '@prisma/client': '^6.5.0' },
    devDependencies: { prisma: '^6.5.0' },
    scripts: {
      'prisma:generate': 'prisma generate',
      'prisma:migrate': 'prisma migrate dev'
    }
  }
}

const NEST_ORM_DEPENDENCIES: Record<
  Orm,
  { dependencies: Record<string, string>; devDependencies: Record<string, string> }
> = {
  mongoose: {
    dependencies: {
      '@nestjs/mongoose': '^11.0.0',
      mongoose: '^8.18.0'
    },
    devDependencies: {}
  },
  sequelize: {
    dependencies: {
      '@nestjs/sequelize': '^11.0.0',
      sequelize: '^6.37.8',
      pg: '^8.16.3',
      'pg-hstore': '^2.3.4'
    },
    devDependencies: { '@types/pg': '^8.15.5' }
  },
  prisma: {
    dependencies: { '@prisma/client': '^6.5.0' },
    devDependencies: { prisma: '^6.5.0' }
  }
}

const ESLINT_DEPS_TS: Record<string, string> = {
  '@eslint/eslintrc': '^3.3.1',
  '@eslint/js': '^9.0.0',
  '@typescript-eslint/eslint-plugin': '^8.32.1',
  '@typescript-eslint/parser': '^8.32.1',
  eslint: '^9.33.0',
  'eslint-config-prettier': '^10.1.5',
  'eslint-plugin-prettier': '^5.4.0',
  globals: '^16.0.0'
}

const ESLINT_DEPS_JS: Record<string, string> = {
  '@eslint/js': '^9.0.0',
  eslint: '^9.33.0',
  'eslint-config-prettier': '^10.1.5',
  'eslint-plugin-prettier': '^5.4.0',
  globals: '^16.0.0'
}

const PRETTIER_DEPS: Record<string, string> = {
  '@ianvs/prettier-plugin-sort-imports': '^4.4.1',
  prettier: '^3.8.1'
}

const HUSKY_DEPS: Record<string, string> = {
  husky: '^9.1.7',
  'lint-staged': '^15.5.0'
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

async function resolveInitChoices(options: InitOptions): Promise<{
  language: Language
  framework: Framework
  orm: Orm
  eslint: boolean
  prettier: boolean
  husky: boolean
}> {
  let language = options.language
    ? normalizeLanguage(options.language)
    : undefined
  let orm = options.orm ? normalizeOrm(options.orm) : undefined

  const answers = await prompts(
    [
      {
        type: language ? null : 'select',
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
    language: language ?? normalizeLanguage(answers.language ?? 'ts'),
    framework: 'express',
    orm: orm ?? normalizeOrm(answers.orm ?? 'mongoose'),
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
    const eslintDir = path.join(templatesRoot, 'tooling', 'eslint', language)
    if (fs.existsSync(path.join(eslintDir, 'eslint.config.js'))) {
      fs.copyFileSync(
        path.join(eslintDir, 'eslint.config.js'),
        path.join(targetDir, 'eslint.config.js')
      )
    }
    if (fs.existsSync(path.join(eslintDir, '.eslintignore'))) {
      fs.copyFileSync(
        path.join(eslintDir, '.eslintignore'),
        path.join(targetDir, '.eslintignore')
      )
    }
    packageJson.devDependencies = mergeDeps(
      packageJson.devDependencies,
      language === 'ts' ? ESLINT_DEPS_TS : ESLINT_DEPS_JS
    )
    packageJson.scripts.lint = `eslint . --ext .${ext}`
    packageJson.scripts['lint:fix'] = `eslint . --ext .${ext} --fix`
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

function applyOrmPackageDeps(
  targetDir: string,
  framework: Framework,
  orm: Orm,
  language: Language,
  projectName: string
) {
  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = readPackageJson(packageJsonPath)
  packageJson.name = projectName

  const ormDeps =
    framework === 'nest' ? NEST_ORM_DEPENDENCIES[orm] : ORM_DEPENDENCIES[orm]

  packageJson.dependencies = mergeDeps(
    packageJson.dependencies,
    ormDeps.dependencies
  )
  packageJson.devDependencies = mergeDeps(
    packageJson.devDependencies,
    ormDeps.devDependencies
  )

  if (language === 'js' && orm === 'sequelize') {
    delete packageJson.devDependencies['@types/pg']
  }

  if (ORM_DEPENDENCIES[orm].scripts) {
    packageJson.scripts = {
      ...packageJson.scripts,
      ...ORM_DEPENDENCIES[orm].scripts
    }
  }

  writePackageJson(packageJsonPath, packageJson)
}

function writeOrmLoader(
  targetDir: string,
  orm: Orm,
  language: Language
) {
  const ext = extForLanguage(language)
  const loaderTpl = path.join(
    getTemplatesRoot(),
    'loaders',
    `${orm}.loader.${ext}.tpl`
  )
  const fallbackTpl = path.join(
    getTemplatesRoot(),
    'loaders',
    `${orm}.loader.ts.tpl`
  )
  const templatePath = fs.existsSync(loaderTpl) ? loaderTpl : fallbackTpl
  writeFromTemplate(
    templatePath,
    path.join(targetDir, `src/loaders/database.loader.${ext}`),
    {}
  )
}

function writePrismaExtras(targetDir: string, framework: Framework, language: Language) {
  writeFromTemplate(
    path.join(getTemplatesRoot(), 'prisma', 'schema.prisma.tpl'),
    path.join(targetDir, 'prisma/schema.prisma'),
    {}
  )

  const envExample = path.join(targetDir, '.env.example')
  if (!fs.existsSync(envExample)) {
    fs.writeFileSync(
      envExample,
      'DATABASE_URL="postgresql://user:password@localhost:5432/app?schema=public"\n',
      'utf8'
    )
  }

  if (framework === 'nest') {
    const ext = extForLanguage(language)
    const prismaServiceTpl = path.join(
      getTemplatesRoot(),
      'nest',
      'prisma',
      `prisma.service.${ext}.tpl`
    )
    const prismaModuleTpl = path.join(
      getTemplatesRoot(),
      'nest',
      'prisma',
      `prisma.module.${ext}.tpl`
    )
    if (fs.existsSync(prismaServiceTpl)) {
      writeFromTemplate(
        prismaServiceTpl,
        path.join(targetDir, `src/prisma/prisma.service.${ext}`),
        {}
      )
    }
    if (fs.existsSync(prismaModuleTpl)) {
      writeFromTemplate(
        prismaModuleTpl,
        path.join(targetDir, `src/prisma/prisma.module.${ext}`),
        {}
      )
    }
  }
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
    console.log('\nRunning prisma generate...')
    const prismaResult = spawnSync(npm, ['exec', 'prisma', 'generate'], {
      cwd: targetDir,
      stdio: 'inherit',
      shell: process.platform === 'win32'
    })
    if (prismaResult.status !== 0) {
      console.warn(
        '\nWarning: prisma generate failed. Run `npx prisma generate` manually.'
      )
    }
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

  const appTemplateDir = path.join(
    getTemplatesRoot(),
    'app',
    choices.framework,
    choices.language
  )

  if (!fs.existsSync(appTemplateDir)) {
    throw new Error(
      `Missing app template for ${choices.framework}/${choices.language} at ${appTemplateDir}`
    )
  }

  copyDirectory(appTemplateDir, targetDir)

  if (choices.language === 'js' && choices.framework === 'express') {
    const indexPath = path.join(targetDir, 'src/index.js')
    if (fs.existsSync(indexPath)) {
      let indexContent = fs.readFileSync(indexPath, 'utf8')
      if (!indexContent.includes('module-alias')) {
        indexContent = `require('module-alias/register')\n${indexContent}`
        fs.writeFileSync(indexPath, indexContent, 'utf8')
      }
    }
  }

  applyOrmPackageDeps(
    targetDir,
    choices.framework,
    choices.orm,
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
  writeOrmLoader(targetDir, choices.orm, choices.language)
  writeOrmArtifacts(targetDir, choices.orm, choices.language)

  if (choices.orm === 'prisma') {
    writePrismaExtras(targetDir, choices.framework, choices.language)
  }

  const config: Omit<ProjectConfig, 'version'> = {
    language: choices.language,
    framework: choices.framework,
    orm: choices.orm,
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
  if (!installed) {
    console.log('  npm install')
    if (choices.orm === 'prisma') {
      console.log('  npx prisma generate')
    }
  }
  console.log('  unc generate module events --fields name:string')
  console.log('  npm run dev')
}
