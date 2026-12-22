import { existsSync } from 'node:fs'

// Variables that are already set win over the ones in .env
if (existsSync('.env')) process.loadEnvFile()

export const env = {
  APP_PORT: Number(process.env.APP_PORT || 3000),
  /** How many proxies (nginx, a load balancer, ...) are in front of the app. */
  TRUST_PROXY: Number(process.env.TRUST_PROXY || 0),
  DATABASE_URL: process.env.DATABASE_URL || ''
}
