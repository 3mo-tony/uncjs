import { get{{moduleSingularPascal}}Schema, list{{modulePascal}}Schema } from '@schema'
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

import { listResponse, sendSuccessResponse, validateBody } from '@utils'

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

  async getAll(req: FastifyRequest, reply: FastifyReply) {
    const query = validateBody(list{{modulePascal}}Schema, req.query)
    const items = await {{moduleServiceName}}.list(query)
    return sendSuccessResponse(
      reply,
      listResponse('{{modulePascal}} retrieved successfully', items)
    )
  }

  async getOne(
    req: FastifyRequest<{ Params: Get{{moduleSingularPascal}}Params }>,
    reply: FastifyReply
  ) {
    const { id } = req.params
    const { include } = validateBody(get{{moduleSingularPascal}}Schema, req.query)
    const item = await {{moduleServiceName}}.readOne({{whereId}}, {
      throwErrorIf: ActionToTakeIf.NotFound,
      ...{{moduleServiceName}}.withRelations(include)
    })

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
