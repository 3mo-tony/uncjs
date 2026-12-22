{{guardImport}}import { {{moduleConstant}}_ENDPOINTS } from '@constants'
import { {{moduleControllerName}} } from '@controllers'
import { validateMiddleware } from '@middlewares'
import {
  create{{moduleSingularPascal}}Schema,
  update{{moduleSingularPascal}}Schema
} from '@schema'
import { Router } from 'express'

const router = Router()
{{guard}}
router.post(
  {{moduleConstant}}_ENDPOINTS.CREATE,
  validateMiddleware(create{{moduleSingularPascal}}Schema),
  {{moduleControllerName}}.create
)

router.get({{moduleConstant}}_ENDPOINTS.GET_ALL, {{moduleControllerName}}.getAll)

router.get({{moduleConstant}}_ENDPOINTS.GET_ONE, {{moduleControllerName}}.getOne)

router.patch(
  {{moduleConstant}}_ENDPOINTS.UPDATE,
  validateMiddleware(update{{moduleSingularPascal}}Schema),
  {{moduleControllerName}}.update
)

router.delete({{moduleConstant}}_ENDPOINTS.DELETE, {{moduleControllerName}}.delete)

export default router
