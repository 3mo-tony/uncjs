import { {{execImport}}spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { after } from 'node:test'

if (existsSync('.env')) process.loadEnvFile()

export interface TestResponse {
  status: number
  body: any
}

export interface TestApp {
  /** Id of the logged-in user, when the project has auth */
  userId: string
  request(
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>
  ): Promise<TestResponse>
}

let counter = 0
export const uniqueNumber = () => (Date.now() % 1_000_000) * 1000 + ++counter
export const unique = () => `${process.pid}-${uniqueNumber()}`

/** SQL records have an id, MongoDB documents an _id. */
export const idOf = (record: any): string => record.id ?? record._id

async function freePort(): Promise<number> {
  const server = createServer().listen(0)
  await once(server, 'listening')
  const { port } = server.address() as { port: number }
  server.close()
  await once(server, 'close')
  return port
}

/** Runs the real app against TEST_DATABASE_URL, and stops it after the tests. */
export async function startApp(): Promise<TestApp> {
  const { TEST_DATABASE_URL } = process.env
  if (!TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL in .env')

  const port = await freePort()
  const env = {
    ...process.env,
    DATABASE_URL: TEST_DATABASE_URL,
    APP_PORT: String(port),
    AUTH_REQUESTS_PER_MINUTE: '1000',
    CODES_PER_HOUR: '1000',
    SMTP_URL: ''
  }
{{migrate}}
  const server = spawn(process.execPath, ['{{entry}}'], { env })
  let log = ''
  server.stdout.on('data', (chunk) => (log += chunk))
  server.stderr.on('data', (chunk) => (log += chunk))
  after(() => server.kill())

  const origin = `http://127.0.0.1:${port}`
  for (let tries = 0; ; tries++) {
    const health = await fetch(`${origin}/health`).catch(() => undefined)
    if (health?.ok) break
    if (tries === 100 || server.exitCode !== null) {
      throw new Error(`The app did not start:\n${log}`)
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  let login: Record<string, string> = {}
  const app: TestApp = {
    userId: '',
    async request(method, path, body, headers = login) {
      const res = await fetch(`${origin}/api/v1${path}`, {
        method,
        headers: {
          ...(body !== undefined && { 'content-type': 'application/json' }),
          ...headers
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      })
      const text = await res.text()
      return { status: res.status, body: text ? JSON.parse(text) : undefined }
    }
  }
{{login}}  return app
}
