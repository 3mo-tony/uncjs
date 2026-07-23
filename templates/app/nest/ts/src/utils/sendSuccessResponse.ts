export function sendSuccessResponse<T>(data: T, statusCode = 200) {
  return { statusCode, data }
}
