import { NextFunction, Request, Response } from 'express'
import { ZodType } from 'zod'

export function validateMiddleware(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    schema.parse(req.body)
    next()
  }
}
