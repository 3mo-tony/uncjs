import { FastifyReply } from 'fastify'

export function sendSuccessResponse<T>(
  reply: FastifyReply,
  payload: T,
  statusCode = 200
) {
  return reply.status(statusCode).send(payload)
}
