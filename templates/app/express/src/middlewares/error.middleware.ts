import { NextFunction, Request, Response } from 'express'

import { errorResponse } from '@utils'

export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Too late to send an error, so let Express close the connection.
  if (res.headersSent) return next(err)

  const error = errorResponse(err, req.headers['accept-language'])
  res
    .status(error.statusCode)
    .set('Content-Language', error.locale)
    .json(error.body)
}
