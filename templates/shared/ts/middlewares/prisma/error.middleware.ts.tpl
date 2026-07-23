import { MESSAGES } from '@constants'
import { NextFunction, Request, Response } from 'express'

import { AppError, logger } from '@utils'

type ErrorResponseBody = {
  success: false
  message: string
  data?: unknown
}

const handlePrismaKnownRequestError = (err: any): AppError => {
  switch (err.code) {
    case 'P2002': {
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : err.meta?.target || 'field'
      return new AppError(
        `Duplicate field value: ${target}. Please use another value.`,
        400
      )
    }
    case 'P2025':
      return new AppError(MESSAGES.notFound('Record'), 404)
    case 'P2003':
      return new AppError('Related record not found (foreign key constraint).', 400)
    default:
      return new AppError(err.message || 'Database request failed.', 400)
  }
}

const handlePrismaValidationError = (err: any): AppError =>
  new AppError(err.message || 'Invalid input data.', 400)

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

  if (err.name === 'PrismaClientKnownRequestError')
    error = handlePrismaKnownRequestError(error)
  if (err.name === 'PrismaClientValidationError')
    error = handlePrismaValidationError(error)
  if (err.code?.startsWith?.('P') && err.name !== 'PrismaClientKnownRequestError')
    error = handlePrismaKnownRequestError(error)
  if (err.name === 'JsonWebTokenError') error = handleJWTError()
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError()

  sendError(error, req, res)
}
