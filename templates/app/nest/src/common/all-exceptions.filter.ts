import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  NotFoundException
} from '@nestjs/common'
import { MESSAGES } from '@constants'
import type { Request, Response } from 'express'

import { AppError, errorResponse } from '@utils'

/** Nest's own errors get a translated message. Yours keep the text you gave them. */
function fromHttpException(exception: HttpException): AppError {
  const { message } = exception
  if (exception instanceof NotFoundException && /^Cannot [A-Z]+ \//.test(message))
    return new AppError(MESSAGES.REQUEST.ROUTE_NOT_FOUND, 404)
  if (exception instanceof BadRequestException && message.includes('JSON'))
    return new AppError(MESSAGES.REQUEST.MALFORMED, 400)
  if (exception.getStatus() === 413)
    return new AppError(MESSAGES.REQUEST.TOO_LARGE, 413)
  return new AppError(message, exception.getStatus())
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp()
    const res = http.getResponse<Response>()
    if (res.headersSent) {
      res.end()
      return
    }

    const error = errorResponse(
      exception instanceof HttpException
        ? fromHttpException(exception)
        : exception,
      http.getRequest<Request>().headers['accept-language']
    )
    res
      .status(error.statusCode)
      .set('Content-Language', error.locale)
      .json(error.body)
  }
}
