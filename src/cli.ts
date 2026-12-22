import { Command } from 'commander'

import { initCommand } from './commands/init'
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
      '-a, --auth <auth>',
      'Authentication: none, jwt, session, or passport (Express and NestJS)'
    )
    .option(
      '--locales <locales>',
      'Languages for error messages, besides English: es, fr, ar'
    )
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
      'Fields as name:type or name:type:optional (quote on PowerShell), e.g. "name:string,price:number"'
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
