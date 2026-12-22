// @file social
import { env } from '@config'
import { MESSAGES } from '@constants'
import { createRemoteJWKSet, errors, jwtVerify } from 'jose'
import { z } from 'zod'

import { AppError } from '@utils'

const PROVIDERS = {
  // @if google
  google: {
    keys: createRemoteJWKSet(
      new URL('https://www.googleapis.com/oauth2/v3/certs')
    ),
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    clientIds: env.GOOGLE_CLIENT_IDS,
    domains: ['gmail.com']
  },
  // @end
  // @if apple
  apple: {
    keys: createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys')),
    issuer: ['https://appleid.apple.com'],
    clientIds: env.APPLE_CLIENT_IDS,
    domains: ['icloud.com', 'me.com', 'mac.com', 'privaterelay.appleid.com']
  }
  // @end
}
export type Provider = keyof typeof PROVIDERS

const claimsSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().toLowerCase().pipe(z.email().max(254)),
  // Apple sends this as text.
  email_verified: z.union([z.literal(true), z.literal('true')]),
  name: z.string().trim().optional(),
  hd: z.string().optional()
})

export interface SocialUser {
  id: string
  email: string
  name: string
  /** Whether the provider runs the mailbox, and not just checked it once in the past. */
  ownsEmail: boolean
}

// The provider could not be reached, so the token may still be fine.
const OUTAGES = ['ERR_JOSE_GENERIC', 'ERR_JWKS_TIMEOUT']

/** Checks the ID token that the provider's sign-in button gives to your app. */
export async function verifySocialToken(
  provider: Provider,
  idToken: string
): Promise<SocialUser> {
  const { keys, issuer, clientIds, domains } = PROVIDERS[provider]
  if (!clientIds.length) {
    throw new AppError(`Login with ${provider} is not set up`, 404)
  }

  const payload = await jwtVerify(idToken, keys, {
    issuer,
    audience: clientIds,
    algorithms: ['RS256'],
    requiredClaims: ['exp']
  }).then(
    (result) => result.payload,
    (error) => {
      if (error instanceof errors.JOSEError && !OUTAGES.includes(error.code)) {
        throw new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)
      }
      throw error
    }
  )
  const claims = claimsSchema.safeParse(payload)
  if (!claims.success) throw new AppError(MESSAGES.AUTH.INVALID_TOKEN, 401)

  const { sub, email, name, hd } = claims.data
  const [mailbox, domain] = email.split('@') as [string, string]
  return {
    id: sub,
    email,
    name: (name || mailbox).slice(0, 100),
    ownsEmail:
      domains.includes(domain) || (provider !== ('apple' as string) && Boolean(hd))
  }
}
