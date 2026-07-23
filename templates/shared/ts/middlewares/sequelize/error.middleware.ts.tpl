import { MESSAGES } from '@constants'
import { NextFunction, Request, Response } from 'express'

import { AppError, logger } from '@utils'

type ErrorResponseBody = {
  success: false
  message: string
  data?: unknown
}

const handleSequelizeValidationError = (err: any): AppError => {
  const errors = (err.errors || []).map((error: any) => error.message)
  return new AppError(errors.join(' \n ') || err.message, 400)
}

const handleSequelizeDatabaseError = (err: any): AppError => {
  const type = err.message?.split('type ')[1]
  const errMsg = type
    ? `Invalid input data for ${type}`
    : err.message || 'Database error'
  return new AppError(errMsg, 400)
}

const handleJWTError = (): AppError => new AppError(MESSAGES.invalid('token'), 401)

const handleJWTExpiredError = (): AppError =>
  new AppError(MESSAGES.AUTH.EXPIRED_TOKEN, 401)

const sendError = (
  err: any,
  _req: Request,
  res: Response<ErrorResponseBody>
): Response => {
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      data: err.validationErrors
    })
  }

  logger.error(err)
  return res.status(500).json({
    success: false,
    message: MESSAGES.GENERAL_ERROR.INTERNAL_SERVER_ERROR,
    data: err.validationErrors
  })
}

export const globalErrorHandler = (
  err: any,
  req: Request,
  res: Response<ErrorResponseBody>,
  _next: NextFunction
): void => {
  err.statusCode = err.statusCode || 500
  err.status = err.status || 'failed'

  let error = Object.assign(err, {})
  error.message = err.message

  if (err.name === 'SequelizeValidationError')
    error = handleSequelizeValidationError(error)
  if (err.name === 'SequelizeUniqueConstraintError')
    error = handleSequelizeValidationError(error)
  if (err.name === 'SequelizeDatabaseError')
    error = handleSequelizeDatabaseError(error)
  if (err.name === 'JsonWebTokenError') error = handleJWTError()
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError()

  sendError(error, req, res)
}
