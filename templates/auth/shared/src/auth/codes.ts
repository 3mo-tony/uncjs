import { randomInt } from 'node:crypto'

import { env } from '@config'

import { authStore } from './auth.store'
import { StoredUser } from './auth.types'
import { Channel } from './identifiers'
import { createToken, useToken } from './opaque-token'
import { mayMessage } from './rate-limit'
// @if email
import { sendEmail } from './mailer'
// @end
// @if phone
import { sendSms } from './sms'
// @end

export type Purpose = 'verify' | 'login' | 'reset-password' | 'second-factor'

const MINUTES = 10
const MAX_ATTEMPTS = 5

/** Sends a 6-digit code. An older code for the same purpose stops working. */
export async function sendCode(
  user: StoredUser,
  purpose: Purpose,
  channel: Channel
): Promise<void> {
  const address = user[channel]
  if (!address || !(await mayMessage(`${purpose}:${address}`))) return

  const type = `${purpose}:${channel}`
  const code = String(randomInt(1_000_000)).padStart(6, '0')
  await authStore.deleteTokens(user.id, type)
  await createToken(type, user.id, MINUTES, `${user.id}:${code}`)

  const text = `${code} is your ${env.APP_NAME} code. It works for ${MINUTES} minutes. Never share it with anyone.`
  // @if both
  if (channel === 'email') {
    await sendEmail(address, `Your ${env.APP_NAME} code`, text)
  } else {
    await sendSms(address, text)
  }
  // @end
  // @if !phone
  await sendEmail(address, `Your ${env.APP_NAME} code`, text)
  // @end
  // @if !email
  await sendSms(address, text)
  // @end
}

/** Each code works once, and stops working after too many wrong guesses. */
export async function useCode(
  user: StoredUser,
  purpose: Purpose,
  channel: Channel,
  code: string
): Promise<boolean> {
  const type = `${purpose}:${channel}`
  if (!(await authStore.countAttempt(user.id, type, MAX_ATTEMPTS))) return false
  return Boolean(await useToken(type, `${user.id}:${code}`))
}
