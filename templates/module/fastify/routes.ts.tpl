{{guardImport}}import { {{moduleConstant}}_ENDPOINTS } from '@constants'
import { {{moduleControllerName}} } from '@controllers'
import { validateMiddleware } from '@middlewares'
import {
  create{{moduleSingularPascal}}Schema,
  update{{moduleSingularPascal}}Schema
} from '@schema'
import {
  Create{{moduleSingularPascal}}RequestBody,
  Delete{{moduleSingularPascal}}Params,
  Get{{moduleSingularPascal}}Params,
  Update{{moduleSingularPascal}}Params,
  Update{{moduleSingularPascal}}RequestBody
} from '@types'
import { FastifyInstance } from 'fastify'

export default async function {{moduleCamel}}Routes(app: FastifyInstance) {
{{guard}}  app.post<{ Body: Create{{moduleSingularPascal}}RequestBody }>(
    {{moduleConstant}}_ENDPOINTS.CREATE,
    { preHandler: validateMiddleware(create{{moduleSingularPascal}}Schema) },
    {{moduleControllerName}}.create
  )

  app.get({{moduleConstant}}_ENDPOINTS.GET_ALL, {{moduleControllerName}}.getAll)

  app.get<{ Params: Get{{moduleSingularPascal}}Params }>(
    {{moduleConstant}}_ENDPOINTS.GET_ONE,
    {{moduleControllerName}}.getOne
  )

  app.patch<{
    Params: Update{{moduleSingularPascal}}Params
    Body: Update{{moduleSingularPascal}}RequestBody
  }>(
    {{moduleConstant}}_ENDPOINTS.UPDATE,
    { preHandler: validateMiddleware(update{{moduleSingularPascal}}Schema) },
    {{moduleControllerName}}.update
  )

  app.delete<{ Params: Delete{{moduleSingularPascal}}Params }>(
    {{moduleConstant}}_ENDPOINTS.DELETE,
    {{moduleControllerName}}.delete
  )
}
