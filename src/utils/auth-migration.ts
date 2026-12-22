import fs from 'node:fs'
import path from 'node:path'

import { applyDirectives, Flags } from './directives'
import { getTemplatesRoot } from './template'

const TEMPLATE =
  'auth/orm/sequelize/src/migrations/20260101000000-create-auth.ts'

/** name -> column definition of the users table */
function userColumns(source: string): Map<string, string> {
  const table = source.slice(0, source.indexOf("'auth_tokens'"))
  return new Map(
    [...table.matchAll(/^ {4}(\w+): (\{ .* \}),$/gm)].map(
      ([, name, definition]) => [name!, definition!]
    )
  )
}

const withoutUnique = (definition: string) =>
  definition.replace(', unique: true', '')

/** A Sequelize migration from one set of login options to a larger one. */
export function authMigration(before: Flags, after: Flags): string | undefined {
  const template = fs.readFileSync(
    path.join(getTemplatesRoot(), TEMPLATE),
    'utf8'
  )
  const from = userColumns(applyDirectives(template, before)!)
  const source = applyDirectives(template, after)!
  const up: string[] = []
  const down: string[] = []

  for (const [name, definition] of userColumns(source)) {
    if (from.get(name) === definition) continue
    if (from.has(name)) {
      up.push(
        // Only ever to allow empty values, which is safe to leave as it is.
        `changeColumn('auth_users', '${name}', ${withoutUnique(definition).replace(' }', ', allowNull: true }')})`
      )
      continue
    }
    up.push(`addColumn('auth_users', '${name}', ${withoutUnique(definition)})`)
    down.push(`removeColumn('auth_users', '${name}')`)
    // SQLite cannot add a unique column, but it can add the index afterwards.
    if (definition.includes('unique')) {
      up.push(
        `addIndex('auth_users', ['${name}'], { unique: true, name: 'auth_users_${name}' })`
      )
      // Runs in reverse, so the index goes before its column.
      down.push(`removeIndex('auth_users', 'auth_users_${name}')`)
    }
  }

  let passkeys = ''
  if (after.has('passkey') && !before.has('passkey')) {
    passkeys = source.slice(
      source.indexOf("  await queryInterface.createTable('auth_passkeys'"),
      source.indexOf('}\n\nexport async function down')
    )
    down.push("dropTable('auth_passkeys')")
  }
  if (!up.length && !passkeys) return undefined

  const calls = (lines: string[]) =>
    lines.map((line) => `  await queryInterface.${line}\n`).join('')
  const header = passkeys
    ? source.slice(0, source.indexOf('export async function up'))
    : "import { DataTypes, QueryInterface } from 'sequelize'\n\n"
  const pragma = (value: string) =>
    `  if (queryInterface.sequelize.getDialect() === 'sqlite') {\n    await queryInterface.sequelize.query('PRAGMA foreign_keys = ${value}')\n  }\n`
  const run = (body: string) =>
    `  // SQLite copies the table to change it, which must not delete what refers to it.\n${pragma('OFF')}${body}${pragma('ON')}`

  return `${header}export async function up(queryInterface: QueryInterface): Promise<void> {
${run(calls(up) + passkeys)}}

export async function down(queryInterface: QueryInterface): Promise<void> {
${run(calls(down.reverse()))}}
`
}
