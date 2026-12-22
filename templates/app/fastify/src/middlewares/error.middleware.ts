import { FastifyReply, FastifyRequest } from 'fastify'

import { errorResponse } from '@utils'

export function globalErrorHandler(
  err: unknown,
  req: FastifyRequest,
  reply: FastifyReply
) {
  const error = errorResponse(err, req.headers['accept-language'])
  return reply
    .status(error.statusCode)
    .header('Content-Language', error.locale)
    .send(error.body)
}
