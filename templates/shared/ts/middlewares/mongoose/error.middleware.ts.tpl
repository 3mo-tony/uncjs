import { MESSAGES } from '@constants'
import { NextFunction, Request, Response } from 'express'

import { AppError, logger } from '@utils'

type ErrorResponseBody = {
  success: false
  message: string
  data?: unknown
}

const handleCastErrorDB = (err: any): AppError => {
  const message = `Invalid ${err.path}: ${err.value}.`
  return new AppError(message, 400)
}

const handleDuplicateFieldsDB = (err: any): AppError => {
  const match = err.message?.match(/(["'])(\\?.)*?\1/)
  const value = match?.[0] ?? 'unknown'
  const message = `Duplicate field value: ${value}. Please use another value.`
  return new AppError(message, 400)
}

const handleValidationErrorDB = (err: any): AppError => {
  const errors = Object.values(err.errors || {}).map((el: any) => el.message)
  const message = `Invalid input data. ${errors.join('. ')}`
  return new AppError(message, 400)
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

  if (err.name === 'CastError') error = handleCastErrorDB(error)
  if (err.code === 11000) error = handleDuplicateFieldsDB(err)
  if (err.name === 'ValidationError') error = handleValidationErrorDB(error)
  if (err.name === 'JsonWebTokenError') error = handleJWTError()
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError()

  sendError(error, req, res)
}
