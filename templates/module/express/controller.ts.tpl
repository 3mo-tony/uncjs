import { get{{moduleSingularPascal}}Schema, list{{modulePascal}}Schema } from '@schema'
import { {{moduleServiceName}} } from '@services'
import {
  ActionToTakeIf,
  Create{{moduleSingularPascal}}RequestBody,
  Create{{moduleSingularPascal}}Response,
  Delete{{moduleSingularPascal}}Params,
  Delete{{moduleSingularPascal}}Response,
  Get{{moduleSingularPascal}}Params,
  Get{{moduleSingularPascal}}Response,
  GetAll{{modulePascal}}Response,
  Update{{moduleSingularPascal}}Params,
  Update{{moduleSingularPascal}}RequestBody,
  Update{{moduleSingularPascal}}Response
} from '@types'
import { Request, Response } from 'express'

import { listResponse, sendSuccessResponse, validateBody } from '@utils'

class {{modulePascal}}Controller {
  async create(
    req: Request<any, Create{{moduleSingularPascal}}Response, Create{{moduleSingularPascal}}RequestBody>,
    res: Response<Create{{moduleSingularPascal}}Response>
  ) {
    const item = await {{moduleServiceName}}.create(req.body)
    return sendSuccessResponse(
      res,
      {
        message: '{{moduleSingularPascal}} created successfully',
        data: item
      },
      201
    )
  }

  async getAll(req: Request, res: Response<GetAll{{modulePascal}}Response>) {
    const query = validateBody(list{{modulePascal}}Schema, req.query)
    const items = await {{moduleServiceName}}.list(query)
    return sendSuccessResponse(
      res,
      listResponse('{{modulePascal}} retrieved successfully', items)
    )
  }

  async getOne(
    req: Request<Get{{moduleSingularPascal}}Params, Get{{moduleSingularPascal}}Response>,
    res: Response<Get{{moduleSingularPascal}}Response>
  ) {
    const { id } = req.params
    const { include } = validateBody(get{{moduleSingularPascal}}Schema, req.query)
    const item = await {{moduleServiceName}}.readOne({{whereId}}, {
      throwErrorIf: ActionToTakeIf.NotFound,
      ...{{moduleServiceName}}.withRelations(include)
    })

    return sendSuccessResponse(res, {
      message: '{{moduleSingularPascal}} retrieved successfully',
      data: item
    })
  }

  async update(
    req: Request<
      Update{{moduleSingularPascal}}Params,
      Update{{moduleSingularPascal}}Response,
      Update{{moduleSingularPascal}}RequestBody
    >,
    res: Response<Update{{moduleSingularPascal}}Response>
  ) {
    const { id } = req.params
    const item = await {{moduleServiceName}}.update({{whereId}}, req.body)

    return sendSuccessResponse(res, {
      message: '{{moduleSingularPascal}} updated successfully',
      data: item
    })
  }

  async delete(
    req: Request<Delete{{moduleSingularPascal}}Params, Delete{{moduleSingularPascal}}Response>,
    res: Response<Delete{{moduleSingularPascal}}Response>
  ) {
    const { id } = req.params
    await {{moduleServiceName}}.delete({{whereId}})

    return sendSuccessResponse(
      res,
      {
        message: '{{moduleSingularPascal}} deleted successfully'
      },
      204
    )
  }
}

export const {{moduleControllerName}} = new {{modulePascal}}Controller()
