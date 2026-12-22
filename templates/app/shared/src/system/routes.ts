import { env } from '@config'
import { databaseLoader } from '@loaders'

import { buildOpenApiDocument } from '../swagger'
import { docsPage } from '../swagger/docs-page'

interface SystemResponse {
  status: number
  type: string
  body: string
  headers?: Record<string, string>
}

interface SystemRoute {
  path: string
  handle: () => Promise<SystemResponse>
}

const JSON_TYPE = 'application/json; charset=utf-8'

async function checkDatabase(): Promise<boolean> {
  const timeout = new Promise<never>((_resolve, reject) =>
    setTimeout(() => reject(new Error('Timed out')), 3000).unref()
  )
  return Promise.race([databaseLoader.ping(), timeout]).then(
    () => true,
    () => false
  )
}

const health: SystemRoute = {
  path: '/health',
  handle: async () => {
    const isHealthy = await checkDatabase()
    return {
      status: isHealthy ? 200 : 503,
      type: JSON_TYPE,
      body: JSON.stringify({ status: isHealthy ? 'ok' : 'database unavailable' })
    }
  }
}

const docs: SystemRoute[] = [
  {
    path: '/docs',
    handle: async () => ({
      status: 200,
      type: 'text/html; charset=utf-8',
      body: docsPage,
      headers: {
        'Content-Security-Policy':
          "default-src 'self'; img-src 'self' data:; script-src 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'unsafe-inline' https://cdn.jsdelivr.net"
      }
    })
  },
  {
    path: '/docs/openapi.json',
    handle: async () => ({
      status: 200,
      type: JSON_TYPE,
      body: JSON.stringify(buildOpenApiDocument())
    })
  }
]

/** Routes outside /api/v1: the health check, and the API docs unless in production. */
export const systemRoutes = env.API_DOCS ? [health, ...docs] : [health]
