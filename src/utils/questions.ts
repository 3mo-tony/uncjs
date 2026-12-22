import { LoginConfig } from '../types'

const hint = 'Space to select, Enter to continue'

/** Asked by init, and by add for what a project does not have yet. */
export const LOGIN_QUESTIONS: {
  name: keyof LoginConfig
  message: string
  choices: { title: string; value: string }[]
  min?: number
  instructions: false
  hint: string
}[] = [
  {
    name: 'identifiers',
    message: 'What do users log in with?',
    choices: [
      { title: 'Email', value: 'email' },
      { title: 'Phone number', value: 'phone' },
      { title: 'Username (with email or phone)', value: 'username' }
    ],
    min: 1,
    instructions: false,
    hint
  },
  {
    name: 'loginMethods',
    message: 'And how do they prove who they are?',
    choices: [
      { title: 'Password', value: 'password' },
      { title: 'One-time code (OTP) by email or SMS', value: 'otp' }
    ],
    min: 1,
    instructions: false,
    hint
  },
  {
    name: 'social',
    message: 'Other ways to log in? (these need email)',
    choices: [
      { title: 'Google', value: 'google' },
      { title: 'Apple', value: 'apple' }
    ],
    instructions: false,
    hint: 'Space to select, Enter for none'
  },
  {
    name: 'twoFactor',
    message: 'Two-factor login that users can turn on?',
    choices: [
      { title: 'One-time code (OTP) by email or SMS', value: 'otp' },
      { title: 'Authenticator app (TOTP)', value: 'totp' },
      { title: 'Biometrics (passkeys: fingerprint, face, PIN)', value: 'passkey' }
    ],
    instructions: false,
    hint: 'Space to select, Enter for none'
  }
]
