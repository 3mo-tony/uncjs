import { Response } from 'express'

export function sendSuccessResponse<T>(
  res: Response,
  payload: T,
  statusCode = 200
) {
  return res.status(statusCode).json(payload)
}
