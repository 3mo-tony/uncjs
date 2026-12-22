import { MESSAGES } from '@constants'
{{serviceImport}}
import { AppError, logger } from '@utils'

import {
  // @if password
  ChangePasswordBody,
  // @end
  // @if otp
  CodeLoginBody,
  // @end
  // @if password
  LoginBody,
  // @end
  RegisterBody,
  // @if password
  ResetPasswordBody,
  // @end
  // @if social
  SocialLoginBody,
  // @end
  UpdateProfileBody,
  VerifyBody
} from './auth.schema'
import { authStore, toProfile } from './auth.store'
import { StoredUser, UserProfile } from './auth.types'
import { sendCode, useCode } from './codes'
import {
  confirmOwner,
  // @if password|otp
  findReachable,
  // @end
  getUser,
  isAvailable,
  isVerified
} from './contacts'
// @if password
import { Channel, CHANNELS, identifierKind } from './identifiers'
// @else
import { Channel, CHANNELS } from './identifiers'
// @end
import { createLogin } from './login'
import { useToken } from './opaque-token'
// @if password
import { hashPassword, verifyPassword } from './password'
// @end
// @if social
import { Provider, verifySocialToken } from './social'
// @end
// @if twofactor
import { startTwoFactor } from './two-factor'
// @end

// @if password
// Checked when the account is unknown, so both cases take the same time.
const dummyHash = hashPassword('unused')
// @end

/** For messages that must not delay or break the response. */
function inBackground(work: Promise<unknown>): void {
  work.catch((error) => logger.error('Could not send a code', error))
}

{{serviceDecorator}}class AuthService {
  async register(body: RegisterBody) {
    // @if password
    const { password, ...user } = body
    // @else
    const user = body
    // @end
    for (const channel of CHANNELS) {
      const address = user[channel]
      if (address && !(await isAvailable(channel, address))) {
        throw new AppError(MESSAGES.alreadyExists('User'), 409)
      }
    }
    // @if username
    await this.checkUsername(user.username)
    // @end
    const created = await authStore.createUser({
      ...user,
      // @if password
      passwordHash: await hashPassword(password)
      // @end
    })
    for (const channel of CHANNELS) {
      inBackground(sendCode(created, 'verify', channel))
    }
    return createLogin(created)
  }

  // @if password
  async login(body: LoginBody) {
    return this.startLogin(await this.checkCredentials(body))
  }

  async checkCredentials(body: LoginBody): Promise<StoredUser> {
    const { identifier, password } = body
    const user = await authStore.findUser(identifierKind(identifier), identifier)
    const valid = await verifyPassword(
      password,
      user?.passwordHash ?? (await dummyHash)
    )
    // Accounts made with a code or another provider have no password.
    if (!user?.passwordHash || !valid) {
      throw new AppError(MESSAGES.AUTH.WRONG_CREDENTIALS, 401)
    }
    return user
  }

  // @end
  // @if otp
  /** Answers the same way, and as fast, whether or not the account exists. */
  sendLoginCode(identifier: string): void {
    inBackground(this.sendTo(identifier, 'login'))
  }

  async loginWithCode({ identifier, code }: CodeLoginBody) {
    const found = await findReachable(identifier)
    if (!found || !(await useCode(found.user, 'login', found.channel, code))) {
      throw new AppError(MESSAGES.AUTH.INVALID_CODE, 401)
    }
    const user = await confirmOwner(found.user, found.channel)
    return this.startLogin(user, found.channel)
  }

  // @end
  // @if social
  async loginWithSocial(provider: Provider, body: SocialLoginBody) {
    const { id, email, ownsEmail, ...social } = await verifySocialToken(
      provider,
      body.idToken
    )
    const known = await authStore.findUser(`${provider}Id`, id)
    if (known) {
      const isProven = ownsEmail && known.email === email
      return this.startLogin(known, isProven ? 'email' : undefined)
    }

    if (await isAvailable('email', email)) {
      const user = await authStore.createUser({
        // @if apple
        name: body.name ?? social.name,
        // @else
        name: social.name,
        // @end
        email,
        [`${provider}Id`]: id,
        ...(ownsEmail && { emailVerifiedAt: new Date() })
      })
      if (!ownsEmail) inBackground(sendCode(user, 'verify', 'email'))
      return createLogin(user)
    }

    // The address may have had another owner when the provider checked it.
    const sameEmail = ownsEmail && (await authStore.findUser('email', email))
    if (!sameEmail) throw new AppError(MESSAGES.alreadyExists('User'), 409)
    const user = await confirmOwner(sameEmail, 'email')
    await authStore.updateUser(user.id, { [`${provider}Id`]: id })
    return this.startLogin(user, 'email')
  }

  // @end
  /** Takes the refresh token or the session token. */
  async logout(token: string | undefined): Promise<void> {
    if (token) await useToken('login', token)
  }

  async logoutAll(userId: string): Promise<void> {
    await authStore.deleteTokens(userId, 'login')
  }

  async getProfile(userId: string): Promise<UserProfile> {
    return toProfile(await getUser(userId))
  }

  async updateProfile(userId: string, changes: UpdateProfileBody) {
    // @if username
    const { username } = await getUser(userId)
    if (changes.username !== username) await this.checkUsername(changes.username)
    // @end
    await authStore.updateUser(userId, changes)
    return this.getProfile(userId)
  }

  async sendVerification(userId: string, channel: Channel): Promise<void> {
    const user = await getUser(userId)
    if (!isVerified(user, channel)) await sendCode(user, 'verify', channel)
  }

  async verify(userId: string, { channel, code }: VerifyBody) {
    const user = await getUser(userId)
    if (!(await useCode(user, 'verify', channel, code))) {
      throw new AppError(MESSAGES.AUTH.INVALID_CODE, 400)
    }
    await authStore.updateUser(userId, { [`${channel}VerifiedAt`]: new Date() })
    return this.getProfile(userId)
  }

  // @if password
  /** Logs out every device, then starts a new login for this one. */
  async changePassword(userId: string, body: ChangePasswordBody) {
    const user = await getUser(userId)
    if (
      !user.passwordHash ||
      !(await verifyPassword(body.currentPassword, user.passwordHash))
    ) {
      throw new AppError(MESSAGES.AUTH.WRONG_CREDENTIALS, 401)
    }
    await this.setPassword(userId, body.newPassword)
    return createLogin(user)
  }

  /** Answers the same way, and as fast, whether or not the account exists. */
  forgotPassword(identifier: string): void {
    inBackground(this.sendTo(identifier, 'reset-password'))
  }

  async resetPassword({ identifier, code, newPassword }: ResetPasswordBody) {
    const found = await findReachable(identifier)
    if (
      !found ||
      !(await useCode(found.user, 'reset-password', found.channel, code))
    ) {
      throw new AppError(MESSAGES.AUTH.INVALID_CODE, 400)
    }
    const user = await confirmOwner(found.user, found.channel)
    await this.setPassword(user.id, newPassword)
  }

  private async setPassword(userId: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password)
    await authStore.updateUser(userId, { passwordHash })
    await authStore.deleteTokens(userId, 'login')
  }

  // @end
  // @if password|otp
  private async sendTo(
    identifier: string,
    purpose: 'login' | 'reset-password'
  ): Promise<void> {
    const found = await findReachable(identifier)
    if (found) await sendCode(found.user, purpose, found.channel)
  }

  // @end
  // @if username
  private async checkUsername(username?: string | null): Promise<void> {
    if (username && (await authStore.findUser('username', username))) {
      throw new AppError(MESSAGES.duplicate('username'), 409)
    }
  }

  // @end
  /** Pass the channel that the user just proved to own, if any. */
  // @if twofactor
  async startLogin(user: StoredUser, provenBy?: Channel) {
    return (await startTwoFactor(user, provenBy)) ?? createLogin(user)
  }
  // @else
  async startLogin(user: StoredUser, _provenBy?: Channel) {
    return createLogin(user)
  }
  // @end
}
{{serviceInstance}}