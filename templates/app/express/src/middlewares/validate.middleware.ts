import { NextFunction, Request, Response } from 'express'
import { ZodType } from 'zod'

import { validateBody } from '@utils'

export function validateMiddleware(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.body = validateBody(schema, req.body)
    next()
  }
}
