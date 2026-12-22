import { MESSAGES } from '@constants'

import { AppError } from '@utils'

import { authStore } from './auth.store'
import { StoredUser } from './auth.types'
// @if username
import { Channel, CHANNELS, identifierKind } from './identifiers'
// @else
import { Channel, identifierKind } from './identifiers'
// @end

// @if both
export const isVerified = (user: StoredUser, channel: Channel): boolean =>
  channel === 'email' ? user.emailVerified : user.phoneVerified
// @else
export const isVerified = (user: StoredUser, _channel: Channel): boolean =>
  user.verified
// @end

export async function getUser(id: string): Promise<StoredUser> {
  const user = await authStore.findUser('id', id)
  if (!user) throw new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)
  return user
}

/** Finds the account that a code may give access to, and where to send the code. */
export async function findReachable(
  identifier: string
): Promise<{ user: StoredUser; channel: Channel } | null> {
  const kind = identifierKind(identifier)
  const user = await authStore.findUser(kind, identifier)
  if (!user) return null

  // @if username
  const channels =
    kind === 'username' ? CHANNELS.filter((channel) => user[channel]) : [kind]
  // @else
  const channels = [kind]
  // @end
  const verified = channels.find((channel) => isVerified(user, channel))
  if (verified) return { user, channel: verified }
  // An address nobody confirmed may belong to a stranger, so it gives no access
  // to an account whose owner is already known.
  return user.verified || !channels[0] ? null : { user, channel: channels[0] }
}

/** Call after the user proved that the address is theirs. */
export async function confirmOwner(
  user: StoredUser,
  channel: Channel
): Promise<StoredUser> {
  if (isVerified(user, channel)) return user
  // Anyone could have registered this address, so their access ends here.
  await authStore.updateUser(user.id, {
    // @if password
    passwordHash: null,
    // @end
    // @if google
    googleId: null,
    // @end
    // @if apple
    appleId: null,
    // @end
    // @if otp2
    otpEnabled: false,
    // @end
    // @if totp
    totpSecret: null,
    totpStep: null,
    // @end
    [`${channel}VerifiedAt`]: new Date()
  })
  await authStore.deleteTokens(user.id)
  // @if passkey
  await authStore.deletePasskeys(user.id)
  // @end
  return getUser(user.id)
}

/** Whether a new account may use this address. */
export async function isAvailable(
  channel: Channel,
  address: string
): Promise<boolean> {
  const owner = await authStore.findUser(channel, address)
  if (!owner) return true
  // @if both
  if (owner.verified && !isVerified(owner, channel)) {
    // They have another verified address, and never confirmed this one.
    await authStore.updateUser(owner.id, { [channel]: null })
    return true
  }
  // @end
  return false
}
