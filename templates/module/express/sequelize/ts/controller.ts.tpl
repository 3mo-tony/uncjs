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

import { sendSuccessResponse } from '@utils'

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

  async getAll(_req: Request, res: Response<GetAll{{modulePascal}}Response>) {
    const items = await {{moduleServiceName}}.findAll({})
    return sendSuccessResponse(res, {
      message: '{{modulePascal}} retrieved successfully',
      data: items.results
    })
  }

  async getOne(
    req: Request<Get{{moduleSingularPascal}}Params, Get{{moduleSingularPascal}}Response>,
    res: Response<Get{{moduleSingularPascal}}Response>
  ) {
    const { id } = req.params
    const item = await {{moduleServiceName}}.readOne(
      { where: { id: Number(id) } },
      { throwErrorIf: ActionToTakeIf.NotFound }
    )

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
    const item = await {{moduleServiceName}}.update(
      { where: { id: Number(id) } },
      req.body
    )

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
    await {{moduleServiceName}}.delete({ where: { id: Number(id) } })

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
