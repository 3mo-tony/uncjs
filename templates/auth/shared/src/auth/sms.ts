// @file phone
import { logger } from '@utils'

/** Connect your SMS provider here. Until then, messages are only logged. */
export async function sendSms(to: string, text: string): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    // Codes must never end up in production logs.
    throw new Error('Connect an SMS provider in src/auth/sms')
  }
  logger.info(`SMS to ${to}: ${text}`)

  // const res = await fetch('https://api.your-provider.com/messages', {
  //   method: 'POST',
  //   headers: {
  //     Authorization: `Bearer ${process.env.SMS_API_KEY}`,
  //     'Content-Type': 'application/json'
  //   },
  //   body: JSON.stringify({ to, text })
  // })
  // if (!res.ok) throw new Error(`Could not send the SMS: ${res.status}`)
}
