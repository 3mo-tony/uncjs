import { {{moduleServiceName}} } from '@services'
import {
  ActionToTakeIf,
  Create{{moduleSingularPascal}}RequestBody,
  Delete{{moduleSingularPascal}}Params,
  Get{{moduleSingularPascal}}Params,
  Update{{moduleSingularPascal}}Params,
  Update{{moduleSingularPascal}}RequestBody
} from '@types'
import { FastifyReply, FastifyRequest } from 'fastify'

import { sendSuccessResponse } from '@utils'

class {{modulePascal}}Controller {
  async create(
    req: FastifyRequest<{ Body: Create{{moduleSingularPascal}}RequestBody }>,
    reply: FastifyReply
  ) {
    const item = await {{moduleServiceName}}.create(req.body)
    return sendSuccessResponse(
      reply,
      { message: '{{moduleSingularPascal}} created successfully', data: item },
      201
    )
  }

  async getAll(_req: FastifyRequest, reply: FastifyReply) {
    const items = await {{moduleServiceName}}.findAll({})
    return sendSuccessResponse(reply, {
      message: '{{modulePascal}} retrieved successfully',
      data: items.results
    })
  }

  async getOne(
    req: FastifyRequest<{ Params: Get{{moduleSingularPascal}}Params }>,
    reply: FastifyReply
  ) {
    const { id } = req.params
    const item = await {{moduleServiceName}}.readOne(
      {{whereId}},
      { throwErrorIf: ActionToTakeIf.NotFound }
    )

    return sendSuccessResponse(reply, {
      message: '{{moduleSingularPascal}} retrieved successfully',
      data: item
    })
  }

  async update(
    req: FastifyRequest<{
      Params: Update{{moduleSingularPascal}}Params
      Body: Update{{moduleSingularPascal}}RequestBody
    }>,
    reply: FastifyReply
  ) {
    const { id } = req.params
    const item = await {{moduleServiceName}}.update({{whereId}}, req.body)

    return sendSuccessResponse(reply, {
      message: '{{moduleSingularPascal}} updated successfully',
      data: item
    })
  }

  async delete(
    req: FastifyRequest<{ Params: Delete{{moduleSingularPascal}}Params }>,
    reply: FastifyReply
  ) {
    const { id } = req.params
    await {{moduleServiceName}}.delete({{whereId}})

    return reply.status(204).send()
  }
}

export const {{moduleControllerName}} = new {{modulePascal}}Controller()
