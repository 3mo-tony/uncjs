// @file email
import { env } from '@config'
import nodemailer from 'nodemailer'

import { logger } from '@utils'

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null

if (!transport && process.env.NODE_ENV === 'production') {
  throw new Error('Set SMTP_URL so that emails with codes can be sent')
}

export async function sendEmail(to: string, subject: string, text: string) {
  if (!transport) {
    logger.info(`Email to ${to} (set SMTP_URL to send it): ${text}`)
    return
  }
  await transport.sendMail({ from: env.MAIL_FROM, to, subject, text })
}
