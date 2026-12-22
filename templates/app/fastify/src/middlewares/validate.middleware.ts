import { FastifyRequest } from 'fastify'
import { ZodType } from 'zod'

import { validateBody } from '@utils'

export function validateMiddleware(schema: ZodType) {
  return async (req: FastifyRequest) => {
    req.body = validateBody(schema, req.body)
  }
}
