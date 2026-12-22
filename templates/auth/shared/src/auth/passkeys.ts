// @file passkey
import { env } from '@config'
import {
  AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from '@simplewebauthn/server'

import { AddPasskeyBody } from './auth.schema'
import { authStore } from './auth.store'
import { getUser } from './contacts'
import { createToken, useToken } from './opaque-token'

// Passkeys belong to the domain of your frontend.
const { hostname: rpID, origin: expectedOrigin } = new URL(env.APP_URL)
const MINUTES = 10

type Passkey = AddPasskeyBody['passkey']

const credentialsOf = async (userId: string) =>
  (await authStore.findPasskeys(userId)).map(({ credentialId }) => ({
    id: credentialId
  }))

export async function passkeySetupOptions(userId: string) {
  const user = await getUser(userId)
  const options = await generateRegistrationOptions({
    rpName: env.APP_NAME,
    rpID,
    userName: user.name,
    userID: new Uint8Array(Buffer.from(userId)),
    excludeCredentials: await credentialsOf(userId),
    // Asks for the fingerprint, the face or the PIN of the device.
    authenticatorSelection: { userVerification: 'required' }
  })
  await createToken('passkey-setup', userId, MINUTES, options.challenge)
  return options
}

export async function savePasskey(
  userId: string,
  passkey: Passkey
): Promise<boolean> {
  const result = await verifyRegistrationResponse({
    response: passkey as unknown as RegistrationResponseJSON,
    expectedChallenge: async (challenge) =>
      (await useToken('passkey-setup', challenge)) === userId,
    expectedOrigin,
    expectedRPID: rpID,
    requireUserVerification: true
    // The library throws when the browser's answer makes no sense.
  }).catch(() => undefined)
  if (!result?.verified) return false

  const { id, publicKey, counter } = result.registrationInfo.credential
  await authStore.createPasskey(userId, {
    credentialId: id,
    publicKey: Buffer.from(publicKey).toString('base64'),
    counter
  })
  return true
}

export async function passkeyLoginOptions(userId: string) {
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials: await credentialsOf(userId),
    userVerification: 'required'
  })
  await createToken('passkey-login', userId, MINUTES, options.challenge)
  return options
}

export async function verifyPasskeyLogin(
  userId: string,
  passkey: Passkey
): Promise<boolean> {
  const stored = (await authStore.findPasskeys(userId)).find(
    ({ credentialId }) => credentialId === passkey.id
  )
  if (!stored) return false

  const result = await verifyAuthenticationResponse({
    response: passkey as unknown as AuthenticationResponseJSON,
    expectedChallenge: async (challenge) =>
      (await useToken('passkey-login', challenge)) === userId,
    expectedOrigin,
    expectedRPID: rpID,
    credential: {
      id: stored.credentialId,
      publicKey: new Uint8Array(Buffer.from(stored.publicKey, 'base64')),
      counter: stored.counter
    },
    requireUserVerification: true
  }).catch(() => undefined)
  if (!result?.verified) return false

  await authStore.updatePasskeyCounter(
    stored.credentialId,
    result.authenticationInfo.newCounter
  )
  return true
}
