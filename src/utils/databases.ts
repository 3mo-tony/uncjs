import { Database, Language, Orm } from '../types'

interface Dependencies {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}

const PRISMA_ADAPTERS = {
  postgres: {
    name: '@prisma/adapter-pg',
    provider: 'postgresql',
    class: 'PrismaPg',
    argument: '{ connectionString: process.env.DATABASE_URL }'
  },
  mysql: {
    name: '@prisma/adapter-mariadb',
    provider: 'mysql',
    class: 'PrismaMariaDb',
    argument: "process.env.DATABASE_URL ?? ''"
  },
  sqlite: {
    name: '@prisma/adapter-better-sqlite3',
    provider: 'sqlite',
    class: 'PrismaBetterSqlite3',
    argument: "{ url: process.env.DATABASE_URL ?? '' }"
  }
}

const SEQUELIZE_DRIVERS: Record<string, Record<string, string>> = {
  postgres: { pg: '^8.23.1', 'pg-hstore': '^2.3.4' },
  mysql: { mysql2: '^3.27.0' },
  sqlite: { sqlite3: '^6.0.1' }
}

export function databaseDependencies(
  orm: Orm,
  database: Database
): Dependencies {
  if (database === 'mongodb') {
    return { dependencies: { mongoose: '^9.13.6' }, devDependencies: {} }
  }
  if (orm === 'prisma') {
    return {
      dependencies: {
        [PRISMA_ADAPTERS[database].name]: '^7.10.1',
        '@prisma/client': '^7.10.1'
      },
      devDependencies: { prisma: '^7.10.1' }
    }
  }
  return {
    dependencies: {
      ...SEQUELIZE_DRIVERS[database],
      sequelize: '^6.37.8'
    },
    devDependencies: database === 'postgres' ? { '@types/pg': '^8.23.1' } : {}
  }
}

export function databaseScripts(
  orm: Orm,
  language: Language
): Record<string, string> {
  if (orm === 'prisma') {
    return {
      'db:migrate': 'prisma migrate deploy',
      'prisma:generate': 'prisma generate'
    }
  }
  if (orm === 'sequelize') {
    const migrate =
      language === 'ts' ? 'tsx src/migrate.ts' : 'node src/migrate.js'
    return { 'db:migrate': migrate, 'db:undo': `${migrate} undo` }
  }
  return {}
}

/** Placeholders in the project files of the ORM. */
export function databaseTemplateData(
  database: Database
): Record<string, string> {
  if (database === 'mongodb') return {}
  const adapter = PRISMA_ADAPTERS[database]
  return {
    sequelizeDialect: database,
    prismaProvider: adapter.provider,
    prismaAdapterImport: `import { ${adapter.class} } from '${adapter.name}'`,
    prismaAdapter: `new ${adapter.class}(${adapter.argument})`
  }
}

/** The databases created by docker-compose.yml: "app", and "app_test" for the tests. */
export function databaseUrl(
  orm: Orm,
  database: Database,
  { host = 'localhost', name = 'app' } = {}
): string {
  switch (database) {
    case 'mongodb':
      return `mongodb://${host}:27017/${name}`
    case 'postgres':
      return `postgresql://postgres:postgres@${host}:5432/${name}`
    case 'mysql':
      // MySQL needs TLS or this option to exchange passwords. Fine on your own computer.
      return `mysql://root:root@${host}:3306/${name}?allowPublicKeyRetrieval=true`
    case 'sqlite':
      return `${orm === 'prisma' ? 'file' : 'sqlite'}:./${name}.db`
  }
}
