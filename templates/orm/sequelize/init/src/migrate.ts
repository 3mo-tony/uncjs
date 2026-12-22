import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { databaseLoader } from '@loaders'
import { DataTypes } from 'sequelize'

// Usage: npm run db:migrate, or npm run db:undo to revert the last migration
const script = path.resolve(process.argv[1]!)
const directory = path.join(path.dirname(script), 'migrations')
const load = createRequire(script)

async function migrate() {
  await databaseLoader.authenticate()
  const sequelize = databaseLoader.getConnection()
  const queryInterface = sequelize.getQueryInterface()

  const applied = sequelize.define(
    'migrations',
    { name: { type: DataTypes.STRING, primaryKey: true } },
    { timestamps: false, freezeTableName: true }
  )
  await applied.sync()
  const done = (await applied.findAll()).map((row) => row.get('name') as string)

  const files = readdirSync(directory).filter((file) =>
    /^\d+-.*(?<!\.d)\.[jt]s$/.test(file)
  )
  // Without the extension, because .ts files become .js in production.
  const all = files.map((file) => path.parse(file).name).sort()

  if (process.argv[2] === 'undo') {
    const last = done.sort().at(-1)
    if (!last) return console.log('Nothing to undo')
    await load(path.join(directory, last)).down(queryInterface)
    await applied.destroy({ where: { name: last } })
    return console.log(`Undid ${last}`)
  }

  for (const name of all.filter((name) => !done.includes(name))) {
    await load(path.join(directory, name)).up(queryInterface)
    await applied.create({ name })
    console.log(`Applied ${name}`)
  }
  console.log('The database is up to date')
}

migrate()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => databaseLoader.disconnect())
