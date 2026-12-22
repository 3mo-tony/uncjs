import * as paths from './paths'
import { securitySchemes } from './security'

/** Built from the same Zod schemas that validate requests, so it is always up to date. */
export const buildOpenApiDocument = () => ({
  openapi: '3.1.0',
  info: { title: 'API', version: '1.0.0' },
  servers: [{ url: '/api/v1' }],
  components: { securitySchemes },
  paths: Object.assign({}, ...Object.values(paths))
})
