import { ZodIssue } from 'zod'

export class AppError extends Error {
  statusCode: number
  status: string
  validationErrors: ZodIssue[]
  isOperational: boolean

  constructor(
    message: string,
    statusCode = 500,
    validationErrors: ZodIssue[] = []
  ) {
    super(message)
    this.statusCode = statusCode
    this.validationErrors = validationErrors
    this.status = `${statusCode}`.startsWith('4') ? 'failed' : 'error'
    this.isOperational = true
    Error.captureStackTrace(this, this.constructor)
  }
}
