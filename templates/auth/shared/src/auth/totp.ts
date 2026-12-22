// @file totp
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual
} from 'node:crypto'

import { env } from '@config'

// The settings that every authenticator app supports (RFC 6238).
const SECONDS = 30
const DIGITS = 6
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

if (env.TOTP_KEY.length < 32) {
  throw new Error('Set TOTP_KEY to a random value of at least 32 characters')
}
const encryptionKey = createHash('sha256').update(env.TOTP_KEY).digest()

/** 160 random bits. Every base32 character holds 5 of them. */
export const newSecret = (): string =>
  Array.from(randomBytes(32), (byte) => BASE32[byte % 32]).join('')

function decodeBase32(secret: string): Buffer {
  const bits = Array.from(secret, (char) =>
    BASE32.indexOf(char).toString(2).padStart(5, '0')
  ).join('')
  return Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)))
}

export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const hmac = createHmac('sha1', decodeBase32(secret)).update(counter).digest()
  const offset = hmac.at(-1)! & 15
  const number = hmac.readUInt32BE(offset) & 0x7fffffff
  return String(number % 10 ** DIGITS).padStart(DIGITS, '0')
}

/** Returns the time step of a correct code. Allows clocks to be 30 seconds off. */
export function totpStep(secret: string, code: string): number | null {
  const now = Math.floor(Date.now() / 1000 / SECONDS)
  const step = [now, now - 1, now + 1].find((candidate) =>
    timingSafeEqual(Buffer.from(totpCode(secret, candidate)), Buffer.from(code))
  )
  return step ?? null
}

export function totpUrl(secret: string, account: string): string {
  const label = encodeURIComponent(`${env.APP_NAME}:${account}`)
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(env.APP_NAME)}`
}

// Codes can be made from the secret, so a leaked database must not show it.

export function encrypt(text: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv)
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')
}

export function decrypt(encrypted: string): string {
  const bytes = Buffer.from(encrypted, 'base64')
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey,
    bytes.subarray(0, 12),
    { authTagLength: 16 }
  )
  decipher.setAuthTag(bytes.subarray(12, 28))
  return decipher.update(bytes.subarray(28), undefined, 'utf8') + decipher.final('utf8')
}
