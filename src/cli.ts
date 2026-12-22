import { Command } from 'commander'

import { initCommand } from './commands/init'
import { addCommand } from './commands/add'
import { generateBaseServiceCommand } from './commands/generate-base-service'
import { generateLocaleCommand } from './commands/generate-locale'
import { generateModuleCommand } from './commands/generate-module'
import { CLI_VERSION } from './types'

export async function runCli(argv: string[]) {
  const program = new Command()

  program
    .name('unc')
    .description('Unc.js — scaffold layered backend apps and generate CRUD modules')
    .version(CLI_VERSION)

  program
    .command('init')
    .description('Create a new app from the structure template')
    .argument('[name]', 'Project directory name', '.')
    .option(
      '-w, --framework <framework>',
      'Framework: express, fastify, or nest (TypeScript only)'
    )
    .option('-l, --language <language>', 'Language: ts or js')
    .option('-o, --orm <orm>', 'ORM: mongoose, prisma, or sequelize')
    .option(
      '-d, --database <database>',
      'Database for Prisma and Sequelize: postgres, mysql, or sqlite'
    )
    .option(
      '-a, --auth <auth>',
      'Authentication: none, jwt, session, or passport (Express and NestJS)'
    )
    .option(
      '--identifiers <list>',
      'What users log in with: email, phone, username (default: email)'
    )
    .option('--login <list>', 'How: password, otp (default: password)')
    .option('--social <list>', 'Other logins: google, apple')
    .option(
      '--2fa <list>',
      'Two-factor login users can turn on: otp, totp, passkey (biometrics)'
    )
    .option(
      '--locales <locales>',
      'Languages for error messages, besides English: es, fr, ar'
    )
    .option('--docker', 'Include a Dockerfile and docker-compose.yml')
    .option('--no-docker', 'Skip Docker')
    .option('--eslint', 'Include ESLint')
    .option('--no-eslint', 'Skip ESLint')
    .option('--prettier', 'Include Prettier')
    .option('--no-prettier', 'Skip Prettier')
    .option('--husky', 'Include Husky')
    .option('--no-husky', 'Skip Husky')
    .option('-y, --yes', 'Skip prompts and use defaults for anything not set')
    .option('-f, --force', 'Initialize even if the directory is not empty')
    .action(initCommand)

  const generate = program
    .command('generate')
    .alias('g')
    .description('Generate code in an existing project')

  program
    .command('add')
    .description('Add login, languages, Docker or tools to an existing project')
    .option('-a, --auth <auth>', 'Auth, if there is none: jwt, session, passport')
    .option('--identifiers <list>', 'Also log in with: email, phone, username')
    .option('--login <list>', 'Also log in by: password, otp')
    .option('--social <list>', 'Other logins: google, apple')
    .option('--2fa <list>', 'Two-factor login: otp, totp, passkey (biometrics)')
    .option('--locales <list>', 'Languages for error messages: es, fr, ar')
    .option('--docker', 'Dockerfile and docker-compose.yml')
    .option('--eslint', 'ESLint')
    .option('--prettier', 'Prettier')
    .option('--husky', 'Checks before every commit')
    .option('-f, --force', 'Run even with uncommitted changes')
    .action(addCommand)

  generate
    .command('base-service')
    .description('Generate the ORM base service class')
    .option('-o, --orm <orm>', 'ORM: mongoose, prisma, or sequelize')
    .action(generateBaseServiceCommand)

  generate
    .command('locale <locales...>')
    .description('Add languages for error messages: es, fr, ar')
    .action(generateLocaleCommand)

  generate
    .command('module <name>')
    .description(
      'Generate a full CRUD module (model, service, controller, routes, etc.)'
    )
    .option(
      '-f, --fields <fields>',
      [
        'Fields as name:type, in quotes, e.g. "title:string:unique,price:decimal,authorId:ref:authors"',
        'Types: string, text, number, int, decimal, boolean, date, enum:draft/live, ref:<module>',
        'Lists: string[], number[], int[], boolean[]. Add :optional or :unique at the end'
      ].join('\n')
    )
    .option('-p, --protected', 'Require a logged-in user for every route')
    .action(generateModuleCommand)

  try {
    await program.parseAsync(argv)
  } catch (error) {
    console.error(`Error: ${(error as Error).message}`)
    process.exitCode = 1
  }
}
