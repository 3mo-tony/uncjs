// Stand-ins for an authenticator app and for a phone or laptop with passkeys.
import { createHash, createHmac, createSign, generateKeyPairSync, randomBytes } from 'node:crypto'

/** Written apart from the template, so that both have to agree on RFC 6238. */
export function totp(secret, offset = 0) {
  let value = 0n
  for (const char of secret) {
    value = value * 32n + BigInt('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(char))
  }
  const key = Buffer.from(value.toString(16).padStart((secret.length * 5) / 4, '0'), 'hex')
  const counter = Buffer.alloc(8)
  counter.writeUInt32BE(Math.floor(Date.now() / 30_000) + offset, 4)
  const hash = createHmac('sha1', key).update(counter).digest()
  const start = hash[19] & 0xf
  return String((hash.readUInt32BE(start) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

const sha256 = (data) => createHash('sha256').update(data).digest()

function cbor(value) {
  const head = (major, size) =>
    size < 24
      ? Buffer.from([(major << 5) | size])
      : size < 256
        ? Buffer.from([(major << 5) | 24, size])
        : Buffer.from([(major << 5) | 25, size >> 8, size & 255])
  if (typeof value === 'number') return value < 0 ? head(1, -1 - value) : head(0, value)
  if (typeof value === 'string') return Buffer.concat([head(3, value.length), Buffer.from(value)])
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value])
  return Buffer.concat([head(5, value.size), ...[...value].flat().map(cbor)])
}

export function createPasskey(origin = 'http://localhost:5173') {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const { x, y } = publicKey.export({ format: 'jwk' })
  const id = randomBytes(32)
  let counter = 0

  const authData = (attested, flags) => {
    const count = Buffer.alloc(4)
    count.writeUInt32BE(++counter)
    return Buffer.concat([
      sha256(new URL(origin).hostname),
      Buffer.from([flags | (attested ? 0x40 : 0)]),
      count,
      attested ?? Buffer.alloc(0)
    ])
  }
  const clientData = (type, challenge) =>
    Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }))
  const answer = (response) => ({
    id: id.toString('base64url'),
    rawId: id.toString('base64url'),
    type: 'public-key',
    clientExtensionResults: {},
    response: Object.fromEntries(
      Object.entries(response).map(([key, value]) => [key, value.toString('base64url')])
    )
  })

  return {
    register({ challenge }) {
      const cose = new Map([
        [1, 2], [3, -7], [-1, 1],
        [-2, Buffer.from(x, 'base64url')], [-3, Buffer.from(y, 'base64url')]
      ])
      const attested = Buffer.concat([Buffer.alloc(16), Buffer.from([0, 32]), id, cbor(cose)])
      return answer({
        clientDataJSON: clientData('webauthn.create', challenge),
        attestationObject: cbor(
          new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData(attested, 5)]])
        )
      })
    },
    /** Flag 4 means that the device checked the fingerprint, face or PIN. */
    login({ challenge }, flags = 5) {
      const authenticatorData = authData(undefined, flags)
      const clientDataJSON = clientData('webauthn.get', challenge)
      const signature = createSign('sha256')
        .update(Buffer.concat([authenticatorData, sha256(clientDataJSON)]))
        .sign(privateKey)
      return answer({ clientDataJSON, authenticatorData, signature })
    }
  }
}
