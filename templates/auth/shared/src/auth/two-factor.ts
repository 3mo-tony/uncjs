// @file twofactor
import { randomBytes } from 'node:crypto'

import { MESSAGES } from '@constants'

import { AppError } from '@utils'

import { TwoFactorBody } from './auth.schema'
import { authStore } from './auth.store'
import { StoredUser } from './auth.types'
// @if otp2
import { sendCode, useCode } from './codes'
import { getUser, isVerified } from './contacts'
import { Channel, CHANNELS } from './identifiers'
// @else
import { getUser } from './contacts'
import { Channel } from './identifiers'
// @end
import { createLogin } from './login'
import { createToken, readToken, useToken } from './opaque-token'
// @if passkey
import { passkeyLoginOptions, verifyPasskeyLogin } from './passkeys'
// @end
import { clearGuesses, limitGuesses } from './rate-limit'
// @if totp
import { decrypt, encrypt, newSecret, totpStep, totpUrl } from './totp'
// @end

const CHALLENGE_MINUTES = 10
const RECOVERY_CODES = 10
const HUNDRED_YEARS = 100 * 365 * 24 * 60

// @if otp2
/** A code only counts as a second factor on another channel than the first one. */
const otpChannel = (user: StoredUser, provenBy?: string) =>
  CHANNELS.find(
    (channel) =>
      user.otpEnabled && isVerified(user, channel) && channel !== provenBy
  )

// @end
async function methodsOf(user: StoredUser, provenBy?: string) {
  const methods: string[] = []
  // @if passkey
  if ((await authStore.findPasskeys(user.id)).length) methods.push('passkey')
  // @end
  // @if totp
  if (user.totpStep !== null) methods.push('totp')
  // @end
  // @if otp2
  if (otpChannel(user, provenBy)) methods.push('otp')
  // @end
  return methods
}

/** Returns nothing when the user has no second factor, so the login can go on. */
export async function startTwoFactor(user: StoredUser, provenBy?: Channel) {
  const methods = await methodsOf(user, provenBy)
  if (!methods.length) return undefined
  // The first factor is part of the token, so clients cannot change it.
  const token = await createToken(
    'two-factor',
    user.id,
    CHALLENGE_MINUTES,
    `${provenBy ?? 'none'}.${randomBytes(32).toString('base64url')}`
  )
  return { twoFactor: { token, methods } }
}

async function readChallenge(token: string) {
  const userId = await readToken('two-factor', token)
  if (!userId) throw new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)
  return { user: await getUser(userId), provenBy: token.split('.')[0] }
}
// @if otp2

export async function sendTwoFactorCode(token: string): Promise<void> {
  const { user, provenBy } = await readChallenge(token)
  const channel = otpChannel(user, provenBy)
  if (channel) await sendCode(user, 'second-factor', channel)
}
// @end
// @if passkey

export async function twoFactorPasskeyOptions(token: string) {
  const { user } = await readChallenge(token)
  return passkeyLoginOptions(user.id)
}
// @end

async function isCorrect(
  user: StoredUser,
  provenBy: string | undefined,
  body: TwoFactorBody
): Promise<boolean> {
  switch (body.method) {
    // @if otp2
    case 'otp': {
      const channel = otpChannel(user, provenBy)
      return channel
        ? useCode(user, 'second-factor', channel, body.code)
        : false
    }
    // @end
    // @if totp
    case 'totp': {
      if (!user.totpSecret || user.totpStep === null) return false
      const step = totpStep(decrypt(user.totpSecret), body.code)
      // Each code works once, even if someone saw it being typed.
      return step !== null && authStore.useTotpStep(user.id, step)
    }
    // @end
    // @if passkey
    case 'passkey':
      return verifyPasskeyLogin(user.id, body.passkey)
    // @end
    case 'recovery': {
      const code = body.code.toLowerCase().replace(/[^a-z0-9]/g, '')
      return Boolean(await useToken('recovery', `${user.id}:${code}`))
    }
  }
}

async function finishChallenge(body: TwoFactorBody): Promise<StoredUser> {
  const { user, provenBy } = await readChallenge(body.token)
  await limitGuesses(user.id)
  if (!(await isCorrect(user, provenBy, body))) {
    throw new AppError(MESSAGES.AUTH.INVALID_CODE, 401)
  }
  if (!(await useToken('two-factor', body.token))) {
    throw new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)
  }
  await clearGuesses(user.id)
  return user
}

export async function verifyTwoFactor(body: TwoFactorBody) {
  return createLogin(await finishChallenge(body))
}

/** Needs a fresh login with both factors, so a stolen access token is not enough. */
export async function disableTwoFactor(body: TwoFactorBody) {
  const user = await finishChallenge(body)
  await authStore.updateUser(user.id, {
    // @if otp2
    otpEnabled: false,
    // @end
    // @if totp
    totpSecret: null,
    totpStep: null
    // @end
  })
  // @if passkey
  await authStore.deletePasskeys(user.id)
  // @end
  await authStore.deleteTokens(user.id, 'recovery')
  return createLogin(user)
}

/** Replaces the recovery codes. Needs a fresh login, like disabling. */
export async function renewRecoveryCodes(body: TwoFactorBody) {
  const user = await finishChallenge(body)
  const recoveryCodes = await createRecoveryCodes(user.id)
  return { ...(await createLogin(user)), recoveryCodes }
}

export async function getTwoFactorMethods(userId: string) {
  return { methods: await methodsOf(await getUser(userId)) }
}

async function createRecoveryCodes(userId: string): Promise<string[]> {
  await authStore.deleteTokens(userId, 'recovery')
  const codes: string[] = []
  for (let i = 0; i < RECOVERY_CODES; i++) {
    const code = randomBytes(6).toString('hex')
    await createToken('recovery', userId, HUNDRED_YEARS, `${userId}:${code}`)
    codes.push(`${code.slice(0, 6)}-${code.slice(6)}`)
  }
  return codes
}

/** Recovery codes come with the first method, and are shown only once. */
async function enabled(user: StoredUser) {
  const isFirst = !(await methodsOf(user)).length
  return async () => ({
    ...(await getTwoFactorMethods(user.id)),
    ...(isFirst && { recoveryCodes: await createRecoveryCodes(user.id) })
  })
}
// @if otp2

export async function enableOtp(userId: string) {
  const user = await getUser(userId)
  if (!user.verified) throw new AppError(MESSAGES.AUTH.NOT_VERIFIED, 403)
  const finish = await enabled(user)
  await authStore.updateUser(userId, { otpEnabled: true })
  return finish()
}
// @end
// @if totp

/** Show the URL as a QR code, then confirm it with a code from the app. */
export async function setUpTotp(userId: string) {
  const user = await getUser(userId)
  if (user.totpStep !== null) {
    throw new AppError(MESSAGES.alreadyExists('TOTP'), 409)
  }
  const secret = newSecret()
  await authStore.updateUser(userId, { totpSecret: encrypt(secret) })
  // @if both
  const account = user.email ?? user.phone ?? user.name
  // @end
  // @if !phone
  const account = user.email
  // @end
  // @if !email
  const account = user.phone
  // @end
  return { secret, url: totpUrl(secret, account) }
}

export async function confirmTotp(userId: string, code: string) {
  const user = await getUser(userId)
  if (user.totpStep !== null || !user.totpSecret) {
    throw new AppError(MESSAGES.AUTH.INVALID_CODE, 400)
  }
  await limitGuesses(userId)
  const step = totpStep(decrypt(user.totpSecret), code)
  if (step === null) throw new AppError(MESSAGES.AUTH.INVALID_CODE, 400)
  const finish = await enabled(user)
  await authStore.updateUser(userId, { totpStep: step })
  return finish()
}
// @end
// @if passkey

export async function addPasskey(userId: string, save: () => Promise<boolean>) {
  const finish = await enabled(await getUser(userId))
  if (!(await save())) throw new AppError(MESSAGES.AUTH.INVALID_CODE, 400)
  return finish()
}
// @end
