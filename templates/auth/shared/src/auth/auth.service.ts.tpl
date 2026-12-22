import { MESSAGES } from '@constants'
{{serviceImport}}
import { AppError, logger } from '@utils'

import {
  ChangePasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
  UpdateProfileBody
} from './auth.schema'
import { authStore } from './auth.store'
import { UserProfile } from './auth.types'
import { createLogin } from './login'
import { sendPasswordResetEmail, sendVerificationEmail } from './mailer'
import { createToken, useToken } from './opaque-token'
import { hashPassword, verifyPassword } from './password'
import { mayEmail } from './rate-limit'

// Checked when the email is unknown, so both cases take the same time.
const dummyHash = hashPassword('unused')

/** For emails that must not delay or break the response. */
function inBackground(work: Promise<unknown>): void {
  work.catch((error) => logger.error('Could not send an auth email', error))
}

{{serviceDecorator}}class AuthService {
  async register({ name, email, password }: RegisterBody) {
    if (await authStore.findUserByEmail(email)) {
      throw new AppError(MESSAGES.alreadyExists('User'), 409)
    }
    const passwordHash = await hashPassword(password)
    const user = await authStore.createUser({ name, email, passwordHash })
    inBackground(this.sendVerification(user))
    return createLogin(user)
  }

  async login(body: LoginBody) {
    return createLogin(await this.checkCredentials(body))
  }

  async checkCredentials({ email, password }: LoginBody): Promise<UserProfile> {
    const found = await authStore.findUserByEmail(email)
    const valid = await verifyPassword(
      password,
      found?.passwordHash ?? (await dummyHash)
    )
    if (!found || !valid) {
      throw new AppError(MESSAGES.AUTH.WRONG_CREDENTIALS, 401)
    }
    const { passwordHash: _passwordHash, ...user } = found
    return user
  }

  /** Takes the refresh token or the session token. */
  async logout(token: string | undefined): Promise<void> {
    if (token) await useToken('login', token)
  }

  async logoutAll(userId: string): Promise<void> {
    await authStore.deleteTokens(userId, 'login')
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await authStore.findUserById(userId)
    if (!user) throw new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)
    return user
  }

  async updateProfile(userId: string, changes: UpdateProfileBody) {
    await this.getProfile(userId)
    await authStore.updateUser(userId, changes)
    return this.getProfile(userId)
  }

  /** Logs out every device, then starts a new login for this one. */
  async changePassword(userId: string, body: ChangePasswordBody) {
    const { email } = await this.getProfile(userId)
    const user = await this.checkCredentials({
      email,
      password: body.currentPassword
    })
    await this.setPassword(user.id, body.newPassword)
    return createLogin(user)
  }

  async resendVerification(userId: string): Promise<void> {
    const user = await this.getProfile(userId)
    if (!user.emailVerified) await this.sendVerification(user)
  }

  async verifyEmail(token: string): Promise<void> {
    const userId = await useToken('verify-email', token)
    if (!userId) throw new AppError(MESSAGES.AUTH.INVALID_LINK, 400)
    await authStore.updateUser(userId, { emailVerifiedAt: new Date() })
  }

  /** Answers the same way, and as fast, whether or not the account exists. */
  forgotPassword(email: string): void {
    inBackground(this.sendPasswordReset(email))
  }

  async resetPassword({ token, newPassword }: ResetPasswordBody) {
    const userId = await useToken('reset-password', token)
    if (!userId) throw new AppError(MESSAGES.AUTH.INVALID_LINK, 400)
    await this.setPassword(userId, newPassword)
  }

  private async setPassword(userId: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password)
    await authStore.updateUser(userId, { passwordHash })
    await authStore.deleteTokens(userId, 'login')
    await authStore.deleteTokens(userId, 'reset-password')
  }

  private async sendVerification(user: UserProfile): Promise<void> {
    if (!(await mayEmail('verify-email', user.email))) return
    const token = await createToken('verify-email', user.id, 24 * 60)
    await sendVerificationEmail(user.email, token)
  }

  private async sendPasswordReset(email: string): Promise<void> {
    const user = await authStore.findUserByEmail(email)
    if (!user || !(await mayEmail('reset-password', email))) return
    const token = await createToken('reset-password', user.id, 30)
    await sendPasswordResetEmail(email, token)
  }
}
{{serviceInstance}}