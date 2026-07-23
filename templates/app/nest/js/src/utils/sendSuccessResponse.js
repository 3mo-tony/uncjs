function sendSuccessResponse(data, statusCode = 200) {
  return { statusCode, data }
}

module.exports = { sendSuccessResponse }
