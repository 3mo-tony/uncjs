const env = {
  APP_PORT: Number(process.env.APP_PORT || 3000),
  DATABASE_URL: process.env.DATABASE_URL || ''
}

module.exports = { env }
