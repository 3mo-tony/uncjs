import { env } from '@config'
import nodemailer from 'nodemailer'

import { logger } from '@utils'

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null

if (!transport && process.env.NODE_ENV === 'production') {
  throw new Error('Set SMTP_URL so verification and password emails can be sent')
}

async function sendEmail(to: string, subject: string, text: string) {
  if (!transport) {
    logger.info(`Email to ${to} (set SMTP_URL to send it): ${subject}\n${text}`)
    return
  }
  await transport.sendMail({ from: env.MAIL_FROM, to, subject, text })
}

// The links open your frontend, which then calls the API with the token.

export function sendVerificationEmail(to: string, token: string) {
  return sendEmail(
    to,
    'Verify your email address',
    `Open this link to verify your email address. It works for 24 hours.\n\n${env.APP_URL}/verify-email?token=${token}`
  )
}

export function sendPasswordResetEmail(to: string, token: string) {
  return sendEmail(
    to,
    'Reset your password',
    `Open this link to choose a new password. It works for 30 minutes.\n\n${env.APP_URL}/reset-password?token=${token}\n\nIf you did not ask for this, you can ignore this email.`
  )
}
