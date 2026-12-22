import { env } from '@config'
import { MESSAGES } from '@constants'
import { RateLimiterMemory, RateLimiterRes } from 'rate-limiter-flexible'

import { AppError } from '@utils'

// shortcut: counted per server process, switch to RateLimiterRedis when you run several
const requests = new RateLimiterMemory({
  points: env.AUTH_REQUESTS_PER_MINUTE,
  duration: 60
})
const messages = new RateLimiterMemory({
  points: env.CODES_PER_HOUR,
  duration: 60 * 60
})
// @if twofactor
const guesses = new RateLimiterMemory({ points: 10, duration: 60 * 60 })
// @end

async function consume(limiter: RateLimiterMemory, key: string) {
  try {
    await limiter.consume(key)
    return true
  } catch (error) {
    if (error instanceof RateLimiterRes) return false
    throw error
  }
}

/** One person usually controls a whole /64 block of IPv6 addresses. */
function networkOf(ip: string): string {
  if (!ip.includes(':') || ip.startsWith('::ffff:')) return ip
  const [start = '', end] = ip.split('::')
  const head = start.split(':').filter(Boolean)
  const tail = end ? end.split(':') : []
  const zeros = end === undefined ? 0 : 8 - head.length - tail.length
  return [...head, ...Array(zeros).fill('0'), ...tail].slice(0, 4).join(':')
}

export async function limitRequests(ip = ''): Promise<void> {
  if (!(await consume(requests, networkOf(ip)))) {
    throw new AppError(MESSAGES.SECURITY.TOO_MANY_REQUESTS, 429)
  }
}

/** Stops anyone from flooding an inbox or phone: a few messages of each kind per hour. */
export function mayMessage(key: string): Promise<boolean> {
  return consume(messages, key)
}
// @if twofactor

/** For someone who already has the password: 10 guesses per hour. */
export async function limitGuesses(userId: string): Promise<void> {
  if (!(await consume(guesses, userId))) {
    throw new AppError(MESSAGES.SECURITY.TOO_MANY_REQUESTS, 429)
  }
}

export async function clearGuesses(userId: string): Promise<void> {
  await guesses.delete(userId)
}
// @end
