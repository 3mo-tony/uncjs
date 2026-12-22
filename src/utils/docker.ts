import fs from 'node:fs'
import path from 'node:path'

import { Database, ProjectConfig } from '../types'
import { databaseUrl } from './databases'
import { getTemplatesRoot } from './template'

type Choices = Pick<
  ProjectConfig,
  'framework' | 'language' | 'orm' | 'database'
>

const INIT_SQL =
  './docker/init.sql:/docker-entrypoint-initdb.d/init.sql:ro'

const SERVICES: Record<
  Exclude<Database, 'sqlite'>,
  { image: string; port: number; env: string[]; volumes: string[]; test: string }
> = {
  mongodb: {
    image: 'mongo:8',
    port: 27017,
    env: [],
    volumes: ['data:/data/db'],
    test: "mongosh --quiet --eval 'db.runCommand({ ping: 1 })'"
  },
  postgres: {
    image: 'postgres:17-alpine',
    port: 5432,
    env: ['POSTGRES_PASSWORD: postgres', 'POSTGRES_DB: app'],
    volumes: ['data:/var/lib/postgresql/data', INIT_SQL],
    test: 'pg_isready -h localhost -U postgres -d app'
  },
  mysql: {
    image: 'mysql:8.4',
    port: 3306,
    env: ['MYSQL_ROOT_PASSWORD: root', 'MYSQL_DATABASE: app'],
    volumes: ['data:/var/lib/mysql', INIT_SQL],
    // Over TCP, because the temporary server used for the setup has none.
    test: 'mysqladmin ping -h 127.0.0.1 -uroot -proot'
  }
}

const list = (items: string[], indent: number) =>
  items.map((item) => `${' '.repeat(indent)}- ${item}\n`).join('')

function dockerfile({ framework, language, orm, database }: Choices): string {
  const isJs = language === 'js'
  // The volume for the SQLite file takes over the owner of this folder.
  const dataFolder =
    database === 'sqlite' ? 'RUN mkdir /data && chown node:node /data\n' : ''
  const build = [
    // Prisma's migration engine needs OpenSSL.
    ...(orm === 'prisma'
      ? [
          'RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*'
        ]
      : []),
    'COPY package*.json ./',
    'RUN npm ci',
    'COPY . .',
    ...(orm === 'prisma' ? ['RUN npx prisma generate'] : []),
    ...(isJs ? [] : ['RUN npm run build'])
  ]
  const entry = isJs
    ? 'src/index.js'
    : framework === 'nest'
      ? 'dist/main.js'
      : 'dist/index.js'
  const output = isJs ? 'src' : 'dist'

  return `FROM node:24-trixie-slim AS build
WORKDIR /app
${dataFolder}${build.join('\n')}

FROM build AS pruned
RUN npm prune --omit=dev

FROM node:24-trixie-slim
ENV NODE_ENV=production
WORKDIR /app
${dataFolder}COPY --from=pruned /app/package.json ./
COPY --from=pruned /app/node_modules ./node_modules
COPY --from=pruned /app/${output} ./${output}
USER node
EXPOSE 3000
HEALTHCHECK CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.APP_PORT || 3000) + '/health').then((res) => process.exit(res.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "${entry}"]
`
}

function compose({ orm, database }: Choices): string {
  const isSqlite = database === 'sqlite'
  const url = isSqlite
    ? `${orm === 'prisma' ? 'file' : 'sqlite'}:/data/app.db`
    : databaseUrl(orm, database, { host: 'db' })
  const migrates = orm !== 'mongoose'
  const environment = `    env_file: .env
    environment:
      DATABASE_URL: ${url}
`
  const volumes = isSqlite ? '    volumes:\n      - data:/data\n' : ''
  const waitForDb = isSqlite
    ? ''
    : '      db:\n        condition: service_healthy\n'
  const waitForMigrate = migrates
    ? '      migrate:\n        condition: service_completed_successfully\n'
    : ''

  let services = `  app:
    build: .
${environment}      APP_PORT: 3000
    ports:
      - '3000:3000'
${volumes}    depends_on:
${waitForDb}${waitForMigrate}    restart: unless-stopped
`
  if (migrates) {
    services += `
  # Creates and updates the tables, then stops
  migrate:
    build:
      context: .
      target: build
    command: npm run db:migrate
${isSqlite ? '    user: node\n' : ''}${environment}${volumes}${waitForDb && `    depends_on:\n${waitForDb}`}`
  }
  if (!isSqlite) {
    const db = SERVICES[database]
    services += `
  db:
    image: ${db.image}
${db.env.length ? `    environment:\n${db.env.map((line) => `      ${line}\n`).join('')}` : ''}    ports:
      # Only reachable from this computer
      - '127.0.0.1:${db.port}:${db.port}'
    volumes:
${list(db.volumes, 6)}    healthcheck:
      test: ["CMD-SHELL", "${db.test}"]
      interval: 5s
      timeout: 5s
      retries: 20
`
  }
  return `# Everything:         docker compose up --build
${isSqlite ? '' : '# Only the database:  docker compose up -d --wait db\n'}services:
${services}
volumes:
  data:
`
}

export function writeDockerFiles(targetDir: string, choices: Choices): void {
  const templates = path.join(getTemplatesRoot(), 'docker')
  const write = (file: string, content: string) =>
    fs.writeFileSync(path.join(targetDir, file), content, 'utf8')

  write('Dockerfile', dockerfile(choices))
  write('docker-compose.yml', compose(choices))
  write(
    '.dockerignore',
    fs.readFileSync(path.join(templates, 'dockerignore'), 'utf8')
  )
  if (['postgres', 'mysql'].includes(choices.database)) {
    fs.mkdirSync(path.join(targetDir, 'docker'), { recursive: true })
    fs.copyFileSync(
      path.join(templates, 'init.sql'),
      path.join(targetDir, 'docker/init.sql')
    )
  }
}
