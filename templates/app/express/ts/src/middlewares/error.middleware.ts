import { NextFunction, Request, Response } from 'express'

import { AppError, logger } from '@utils'

/** Placeholder replaced at init with ORM-specific handlers. */
export const globalErrorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err.statusCode || 500
  if (!(err instanceof AppError) && !err.isOperational) {
    logger.error(err)
  }
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Something went wrong. Please try again later.',
    data: err.validationErrors
  })
}
