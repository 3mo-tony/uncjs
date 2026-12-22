// Scaffolds every framework, language, ORM and auth combination and checks that it works.
// Pass part of a name to run fewer, for example: node scripts/smoke.mjs nest-ts-prisma
// The APIs run when their database is there: SQLite always, the others when TEST_POSTGRES_URL,
// TEST_MYSQL_URL and TEST_MONGO_URL are set. Use scratch databases, because they are ERASED.
import { spawn, spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { createPasskey, totp } from './authenticators.mjs'

const cli = path.resolve('dist/index.js')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uncjs-smoke-'))
const postgresUrl = process.env.TEST_POSTGRES_URL
const mysqlUrl = process.env.TEST_MYSQL_URL
const mongoUrl = process.env.TEST_MONGO_URL
const only = process.argv[2]
const forcedLogin = process.env.LOGIN
const win = process.platform === 'win32'

function run(command, args, cwd, env = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    // Installing packages can take minutes on a slow connection.
    timeout: 600_000,
    env: { ...process.env, ...env },
    shell: win && command !== process.execPath
  })
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`
    )
  }
}

function databaseUrl(name, orm, database) {
  if (database === 'sqlite') return `${orm === 'prisma' ? 'file' : 'sqlite'}:./smoke.db`
  if (database === 'mongodb') return mongoUrl && `${mongoUrl}/${name}-${Date.now()}`
  return database === 'mysql' ? mysqlUrl : postgresUrl
}

async function eraseDatabase(dir, database, url) {
  const require = createRequire(path.join(dir, 'package.json'))
  if (database === 'postgres') {
    const db = new (require('pg').Client)({ connectionString: url })
    await db.connect()
    await db.query('drop schema public cascade; create schema public')
    await db.end()
  } else if (database === 'mysql') {
    const db = await require('mysql2/promise').createConnection(url)
    const name = new URL(url).pathname.slice(1)
    await db.query(`drop database \`${name}\``)
    await db.query(`create database \`${name}\``)
    await db.end()
  }
}

async function withServer(dir, url, port, check) {
  const server = spawn('npm', ['start'], {
    cwd: dir,
    shell: win,
    detached: !win,
    env: {
      ...process.env,
      DATABASE_URL: url,
      CORS_ORIGINS: 'https://app.example.com',
      GOOGLE_CLIENT_ID: 'test',
      APP_PORT: String(port),
      AUTH_REQUESTS_PER_MINUTE: '250',
      CODES_PER_HOUR: '25',
      APPLE_CLIENT_ID: 'test'
    }
  })
  let log = ''
  server.stdout.on('data', (chunk) => (log += chunk))
  server.stderr.on('data', (chunk) => (log += chunk))

  const call = async (method, url, body, headers = {}) => {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1${url}`, {
      method,
      signal: AbortSignal.timeout(10_000),
      headers: {
        ...(body && { 'content-type': 'application/json' }),
        ...headers
      },
      body: typeof body === 'string' ? body : body && JSON.stringify(body)
    })
    const text = await res.text()
    return {
      status: res.status,
      body: text ? JSON.parse(text) : undefined,
      cookie: res.headers.get('set-cookie'),
      language: res.headers.get('content-language')
    }
  }

  try {
    for (let i = 0; ; i++) {
      try {
        await call('GET', '/order-items')
        break
      } catch (error) {
        if (i > 60 || server.exitCode !== null) throw error
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
    }
    await checkSystem(`http://127.0.0.1:${port}`)
    await checkErrors(call)
    await check(call, () => log)
  } catch (error) {
    error.message += `\n${log}`
    throw error
  } finally {
    if (win) spawnSync('taskkill', ['/pid', String(server.pid), '/t', '/f'])
    else if (server.exitCode === null) process.kill(-server.pid)
  }
}

async function checkSystem(origin) {
  const health = await fetch(`${origin}/health`)
  assert.deepEqual([health.status, await health.json()], [200, { status: 'ok' }])
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff')

  const docs = await fetch(`${origin}/docs`)
  assert.match(await docs.text(), /swagger-ui/)
  const { paths } = await (await fetch(`${origin}/docs/openapi.json`)).json()
  const { post } = paths['/posts']
  const { properties } = post.requestBody.content['application/json'].schema
  assert.deepEqual(properties.status.enum, ['draft', 'live'])
  assert.equal(properties.startsAt.format, 'date-time')
  assert.ok(paths['/posts/{id}'].get.parameters.some(({ name }) => name === 'include'))

  const ask = (from, method = 'OPTIONS') =>
    fetch(`${origin}/api/v1/authors`, {
      method,
      headers: { origin: from, 'access-control-request-method': 'POST' }
    })
  const allowed = await ask('https://app.example.com')
  assert.equal(allowed.status, 204)
  assert.equal(
    allowed.headers.get('access-control-allow-origin'),
    'https://app.example.com'
  )
  const other = await ask('https://evil.example.com', 'GET')
  assert.equal(other.headers.get('access-control-allow-origin'), null)
}

/** Relations, field types, lists, filters and paging. */
async function checkFields(call, headers = {}, ownerId) {
  const send = async (status, method, url, body) => {
    const res = await call(method, url, body, headers)
    assert.equal(res.status, status, `${method} ${url}: ${JSON.stringify(res.body)}`)
    return res.body
  }
  const idOf = (record) => record.id ?? record._id
  const author = (await send(201, 'POST', '/authors', { name: 'Ann' })).data
  await send(409, 'POST', '/authors', { name: 'Ann' })
  // Two empty optional unique values are fine
  const post = {
    title: 'First',
    body: 'x'.repeat(5000),
    price: '123456789012.1234',
    views: 1,
    live: true,
    status: 'draft',
    startsAt: '2030-01-15T10:00:00Z',
    tags: ['a', 'b,c'],
    authorId: idOf(author),
    ...(ownerId && { ownerId })
  }
  const first = (await send(201, 'POST', '/posts', post)).data
  assert.equal(first.price, post.price)
  assert.deepEqual(first.tags, post.tags)
  await send(201, 'POST', '/posts', {
    ...post, title: 'Second', price: 7.5, views: 2, status: 'live', parentId: idOf(first)
  })
  await send(201, 'POST', '/posts', { ...post, title: 'Third', live: false, views: 2 })

  const missing = typeof idOf(author) === 'number' ? 987654 : '0'.repeat(24)
  await send(400, 'POST', '/posts', { ...post, authorId: missing })
  await send(400, 'PATCH', `/posts/${idOf(first)}`, { authorId: missing })
  await send(400, 'POST', '/posts', { ...post, status: 'other' })
  await send(400, 'PATCH', `/posts/${idOf(first)}`, { status: 'other' })
  await send(400, 'POST', '/posts', { ...post, views: 1.5 })
  await send(400, 'POST', '/posts', { ...post, price: '1e5' })
  await send(400, 'POST', '/posts', { ...post, title: 'x'.repeat(256) })

  const titles = async (query) =>
    (await send(200, 'GET', `/posts?${query}`)).data.map(({ title }) => title)
  assert.deepEqual(await titles('sort=title'), ['First', 'Second', 'Third'])
  assert.deepEqual(await titles('sort=-views&status=draft'), ['Third', 'First'])
  assert.deepEqual(await titles('live=false'), ['Third'])
  assert.deepEqual(await titles(`parentId=${idOf(first)}`), ['Second'])
  const page = await send(200, 'GET', '/posts?sort=title&limit=2&page=2')
  assert.deepEqual(page.data.map(({ title }) => title), ['Third'])
  assert.deepEqual(page.meta, { page: 2, limit: 2, total: 3, totalPages: 2 })
  for (const query of ['limit=101', 'page=0', 'sort=body', 'include=secret', 'views=x']) {
    await send(400, 'GET', `/posts?${query}`)
  }

  const include = `include=author,parent${ownerId ? ',owner' : ''}`
  const [second] = (await send(200, 'GET', `/posts?title=Second&${include}`)).data
  assert.equal(second.author.name, 'Ann')
  assert.equal(second.parent.title, 'First')
  if (ownerId) {
    assert.equal(second.owner.name, 'Ann')
    assert.ok(!('email' in second.owner), 'other users stay private')
  }
}

async function checkErrors(call) {
  const ask = (language, url = '/nothing-here') =>
    call('GET', url, undefined, { 'accept-language': language })
  const english = await ask('de, en;q=0.5')
  assert.equal(english.status, 404)
  assert.equal(english.body.code, 'routeNotFound')
  assert.equal(english.body.message, 'This address does not exist')
  const arabic = await ask('es-MX;q=0.3, ar-EG, en;q=0.8')
  assert.equal(arabic.language, 'ar')
  assert.equal(arabic.body.code, 'routeNotFound')
  assert.match(arabic.body.message, /\p{Script=Arabic}/u)
  // Spanish is not in the project, and __proto__ is not a language
  assert.equal((await ask('es, __proto__;q=0.9, *;q=0.1')).language, 'en')

  const arabicHeaders = { 'accept-language': 'ar' }
  const invalid = await call('POST', '/order-items', { name: 5 }, arabicHeaders)
  assert.equal(invalid.status, 400)
  assert.deepEqual(invalid.body.data[0].path, ['name'])
  assert.match(invalid.body.data[0].message, /\p{Script=Arabic}/u)
  const malformed = await call('POST', '/order-items', '{bad')
  assert.equal(malformed.status, 400)
  assert.equal(malformed.body.code, 'malformedRequest')
  const sendLarge = () => call('POST', '/order-items', { name: 'x'.repeat(2_000_000) })
  // Fastify may close the connection before the whole body is sent.
  const large = await sendLarge().catch(sendLarge)
  assert.equal(large.status, 413)
  assert.equal(large.body.code, 'payloadTooLarge')
  const nullByte = await call('POST', '/order-items', { name: 'a\0b' })
  assert.ok([201, 400].includes(nullByte.status), `null byte gave ${nullByte.status}`)
  for (const id of ['abc', '99999999999999999999', '%00', "1'--"]) {
    const { status } = await call('GET', `/order-items/${id}`)
    assert.ok([400, 404].includes(status), `${id} gave ${status}`)
  }
}

async function checkCrud(call) {
  const user = { email: 'a@b.c', active: true, joinedAt: '2026-01-01' }
  const created = await call('POST', '/users', { ...user, id: 999 })
  assert.equal(created.status, 201)
  const id = created.body.data.id ?? created.body.data._id
  assert.notEqual(id, 999, 'unknown fields must be dropped')
  const url = `/users/${id}`
  assert.equal((await call('GET', '/users')).body.data.length, 1)
  assert.equal((await call('GET', url)).body.data.email, 'a@b.c')
  assert.equal((await call('PATCH', url, { age: 3.5 })).body.data.age, 3.5)
  assert.equal((await call('POST', '/users', {})).status, 400)
  assert.equal((await call('POST', '/users', '{bad')).status, 400)
  assert.equal((await call('GET', `/users/${'0'.repeat(24)}`)).status, 404)
  assert.equal((await call('DELETE', url)).status, 204)
  assert.equal((await call('GET', '/users')).body.data.length, 0)
}

async function checkAuth(call, getLog, auth, config) {
  const session = auth === 'session'
  const { identifiers, loginMethods, social, twoFactor } = config
  const has = (name) => identifiers.includes(name)
  const hasPassword = loginMethods.includes('password')
  const hasOtp = loginMethods.includes('otp')

  // What a client sends back after logging in
  const credentials = (res) =>
    session
      ? { cookie: res.cookie.split(';')[0] }
      : { authorization: `Bearer ${res.body.data.accessToken}` }
  const send = async (status, method, url, body, headers) => {
    const res = await call(method, url, body, headers)
    assert.equal(res.status, status, `${method} ${url}: ${JSON.stringify(res.body)}`)
    assert.doesNotMatch(JSON.stringify(res.body ?? ''), /passwordHash|totpSecret|sessionToken/)
    return res
  }
  const post = (status, url, body, headers) => send(status, 'POST', `/auth${url}`, body, headers)
  const me = (status, headers) => send(status, 'GET', '/auth/me', undefined, headers)

  // Codes are printed in the log. Each call returns the next one for the address.
  const seen = {}
  const codesFor = (address) =>
    [...getLog().matchAll(/ to (\S+?):? (?:\(.*?\): )?(\d{6}) is your/g)]
      .filter(([, to]) => to === address)
      .map(([, , code]) => code)
  const nextCode = async (address) => {
    const count = (seen[address] ?? 0) + 1
    for (let i = 0; i < 60; i++) {
      const codes = codesFor(address)
      if (codes.length >= count) {
        seen[address] = count
        return codes[count - 1]
      }
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    throw new Error(`No code for ${address}`)
  }
  const noCode = async (address) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    assert.equal(codesFor(address).length, seen[address] ?? 0, `unexpected code for ${address}`)
  }
  const wrongCode = (code) => (code === '000000' ? '111111' : '000000')

  let people = 0
  /** Everything a person can register with, and how they log in later. */
  const newPerson = (name) => {
    const n = ++people
    const person = {
      name,
      ...(has('email') && { email: `p${n}@b.co` }),
      ...(has('phone') && { phone: `+2010000000${n}` }),
      ...(has('username') && { username: `person_${n}` }),
      ...(hasPassword && { password: 'first password' })
    }
    return person
  }
  const clean = (address) => address.toLowerCase().replace(/[\s()]/g, '')
  const register = async (person) => {
    const res = await post(201, '/register', person)
    for (const kind of ['email', 'phone']) if (person[kind]) await nextCode(clean(person[kind]))
    return res
  }
  const main = has('phone') ? 'phone' : 'email'
  const verify = async (person, headers, kind = main) => {
    await post(200, '/send-verification', { channel: kind }, headers)
    const code = await nextCode(person[kind])
    await post(400, '/verify', { channel: kind, code: wrongCode(code) }, headers)
    return post(200, '/verify', { channel: kind, code }, headers)
  }
  const codeLogin = async (person, kind = main, status = 200) => {
    await post(200, '/login/send-code', { identifier: person[kind] })
    const code = await nextCode(person[kind === 'username' ? main : kind])
    return post(status, '/login/code', { identifier: person[kind], code })
  }
  const passwordLogin = (person, status = 200) =>
    post(status, '/login', { identifier: person[main], password: person.password })
  const login = (person) => (hasPassword ? passwordLogin(person) : codeLogin(person))
  const isLoggedOut = (res) =>
    session
      ? me(401, credentials(res))
      : post(401, '/refresh', { refreshToken: res.body.data.refreshToken })

  // Register
  const ann = newPerson('Ann')
  const { [main]: _missing, ...incomplete } = ann
  await post(400, '/register', has('email') && has('phone') ? { name: 'Ann' } : incomplete)
  if (hasPassword) await post(400, '/register', { ...ann, password: 'short' })
  const registered = await register({
    ...ann,
    name: ' Ann ',
    ...(has('email') && { email: ` ${ann.email.toUpperCase()} ` }),
    ...(has('phone') && { phone: ann.phone.replace('+20', '+20 (').replace('100', '100) ') }),
    role: 'admin',
    verified: true,
    emailVerifiedAt: '2026-01-01'
  })
  const { id, createdAt, ...user } = registered.body.data.user
  assert.ok(id && createdAt)
  const { password: _password, ...visible } = ann
  assert.deepEqual(user, {
    ...visible,
    role: 'user',
    verified: false,
    ...(has('email') && { emailVerified: false }),
    ...(has('phone') && { phoneVerified: false })
  })
  await post(409, '/register', { ...newPerson('Eve'), [main]: ann[main] })
  if (has('username')) {
    await post(409, '/register', { ...newPerson('Eve'), username: ann.username })
    await post(400, '/register', { ...newPerson('Eve'), username: 'a@b' })
  }

  // Log in with every identifier and method
  let first = registered
  if (hasPassword) {
    const body = { identifier: ann[main], password: ann.password }
    const wrong = await post(401, '/login', { ...body, password: 'nope' })
    assert.equal(wrong.body.code, 'wrongCredentials')
    const stranger = newPerson('Nobody')
    const unknown = await post(401, '/login', { ...body, identifier: stranger[main] })
    assert.deepEqual(unknown.body, wrong.body, 'must not reveal who has an account')
    await post(400, '/login', { identifier: { $ne: null }, password: { $ne: null } })
    await post(400, `/login?${new URLSearchParams(body)}`, {})
    for (const kind of identifiers) {
      first = await post(200, '/login', { ...body, identifier: ann[kind] })
    }
  }
  if (session) {
    assert.match(first.cookie, /HttpOnly; SameSite=Lax/)
    assert.ok(!JSON.stringify(first.body).includes(credentials(first).cookie.split('=')[1]))
  }
  for (const provider of ['google', 'apple']) {
    const isOn = social.includes(provider)
    await post(isOn ? 401 : 404, `/${provider}`, { idToken: 'x' })
    if (isOn) await post(400, `/${provider}`, {})
  }
  if (!hasOtp) await post(404, '/login/send-code', { identifier: ann[main] })
  if (!hasPassword) await post(404, '/login', { identifier: ann[main], password: 'x' })

  // Generated with --protected
  await checkFields(call, credentials(first), id)
  await send(401, 'GET', '/posts')
  await send(401, 'GET', '/posts', undefined, { cookie: 'session=x', authorization: 'Bearer x' })
  await send(401, 'POST', '/posts', {})
  await send(200, 'GET', '/order-items')

  // Profile
  await me(401)
  await send(400, 'PATCH', '/auth/me', { name: '' }, credentials(first))
  const patch = { name: 'Anna', role: 'admin', email: 'z@b.co', phone: '+201234567890' }
  const updated = (await send(200, 'PATCH', '/auth/me', patch, credentials(first))).body.data
  assert.deepEqual([updated.name, updated.role, updated[main]], ['Anna', 'user', ann[main]])
  if (has('username')) {
    const bob = newPerson('Bob')
    await register(bob)
    await send(409, 'PATCH', '/auth/me', { username: bob.username }, credentials(first))
    await send(200, 'PATCH', '/auth/me', { username: ann.username }, credentials(first))
  }

  // Verify the address
  await post(401, '/verify', { channel: main, code: '123456' })
  const verified = await verify(ann, credentials(first))
  assert.equal(verified.body.data.verified, true)
  await post(200, '/send-verification', { channel: main }, credentials(first))
  await noCode(ann[main])

  if (hasOtp) {
    const stranger = newPerson('Nobody')
    const known = await post(200, '/login/send-code', { identifier: ann[main] })
    const code = await nextCode(ann[main])
    const other = await post(200, '/login/send-code', { identifier: stranger[main] })
    assert.deepEqual(known.body, other.body, 'must not reveal who has an account')
    await noCode(stranger[main])
    const attempt = (status, value) =>
      post(status, '/login/code', { identifier: ann[main], code: value })
    await attempt(401, wrongCode(code))
    const both = await Promise.all([1, 2].map(() =>
      call('POST', '/auth/login/code', { identifier: ann[main], code })
    ))
    assert.deepEqual(both.map(({ status }) => status).sort(), [200, 401], 'codes work once')
    first = both.find(({ status }) => status === 200)

    await post(200, '/login/send-code', { identifier: ann[main] })
    const guessed = await nextCode(ann[main])
    for (let i = 0; i < 5; i++) await attempt(401, wrongCode(guessed))
    await attempt(401, guessed)
    if (has('username')) await codeLogin(ann, 'username')
  }

  // An address that someone else registered first
  const claim = newPerson('Thief')
  const thief = await register(claim)
  if (hasOtp) {
    const owner = await codeLogin(claim)
    assert.equal(owner.body.data.user.verified, true)
    await isLoggedOut(thief)
    if (hasPassword) await passwordLogin(claim, 401)
  }
  if (has('email') && has('phone') && hasOtp) {
    // Ann's phone is verified and her email is not, so the email opens nothing.
    await post(200, '/login/send-code', { identifier: ann.email })
    await noCode(ann.email)
    // Its real owner can take it.
    await post(201, '/register', { ...newPerson('Owner'), email: ann.email })
    await nextCode(ann.email)
    assert.equal((await me(200, credentials(first))).body.data.email, null)
  }

  let current = first
  if (!session) {
    // Unsigned token with the same claims
    const claims = first.body.data.accessToken.split('.')[1]
    const none = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')
    await me(401, { authorization: `Bearer ${none}.${claims}.` })

    const old = { refreshToken: first.body.data.refreshToken }
    const both = await Promise.all([
      call('POST', '/auth/refresh', old),
      call('POST', '/auth/refresh', old)
    ])
    assert.deepEqual(both.map((res) => res.status).sort(), [200, 401])
    current = both.find((res) => res.status === 200)
    await post(401, '/refresh', old)
  }

  if (hasPassword) {
    // Change the password
    const change = { currentPassword: ann.password, newPassword: 'second password' }
    await post(401, '/change-password', change)
    const bad = { ...change, currentPassword: 'nope' }
    await post(401, '/change-password', bad, credentials(current))
    const changed = await post(200, '/change-password', change, credentials(current))
    await passwordLogin(ann, 401)
    await isLoggedOut(current)

    // Reset a forgotten password
    const known = await post(200, '/forgot-password', { identifier: ann[main] })
    const other = await post(200, '/forgot-password', { identifier: newPerson('No')[main] })
    assert.deepEqual(known.body, other.body, 'must not reveal who has an account')
    const code = await nextCode(ann[main])
    const reset = { identifier: ann[main], code, newPassword: 'third password' }
    await post(400, '/reset-password', { ...reset, code: wrongCode(code) })
    if (hasOtp) await post(401, '/login/code', { identifier: ann[main], code })
    await post(200, '/reset-password', reset)
    await post(400, '/reset-password', reset)
    await isLoggedOut(changed)
    ann.password = reset.newPassword
  }

  // Log out
  const a = await login(ann)
  const b = await login(ann)
  const logoutBody = session ? undefined : { refreshToken: a.body.data.refreshToken }
  const out = await post(204, '/logout', logoutBody, credentials(a))
  if (session) assert.match(out.cookie, /Max-Age=0/)
  await isLoggedOut(a)
  await post(204, '/logout-all', undefined, credentials(b))
  await isLoggedOut(b)

  if (twoFactor.length) {
    await checkTwoFactor({ config, ann, login, call, post, send, nextCode, codeLogin, credentials, wrongCode, main })
  } else await post(404, '/2fa/verify', {})

  if (hasOtp) {
    const flooded = newPerson('Flo')
    await register(flooded)
    for (let i = 0; i < 30; i++) await post(200, '/login/send-code', { identifier: flooded[main] })
    // They are sent in the background, which takes a while on slow disks.
    for (let i = 0; i < 100 && codesFor(flooded[main]).length < 26; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
    assert.equal(codesFor(flooded[main]).length, 1 + 25, 'one address gets a limited number of codes')
  }

  // Rate limit, which a forged X-Forwarded-For must not avoid
  for (let i = 0; ; i++) {
    const headers = { 'x-forwarded-for': `10.0.0.${i % 250}`, 'accept-language': 'ar' }
    const res = await call('POST', '/auth/register', {}, headers)
    if (res.status === 429) {
      assert.equal(res.body.code, 'tooManyRequests')
      break
    }
    assert.ok(i < 300, 'no rate limit')
  }
}

async function checkTwoFactor(tools) {
  const { config, ann, login, post, send, nextCode, codeLogin, credentials, wrongCode, main } = tools
  const { twoFactor, loginMethods } = config
  const headers = credentials(await login(ann))
  await send(401, 'GET', '/auth/2fa')
  assert.deepEqual((await send(200, 'GET', '/auth/2fa', undefined, headers)).body.data, { methods: [] })

  const device = createPasskey()
  let recoveryCodes
  const expectRecovery = ({ body }) => {
    // Only the first method comes with recovery codes.
    if (recoveryCodes) assert.equal(body.data.recoveryCodes, undefined)
    else recoveryCodes = body.data.recoveryCodes
    assert.equal(recoveryCodes.length, 10)
  }
  let secret
  if (twoFactor.includes('passkey')) {
    const options = async () => (await post(200, '/2fa/passkeys/options', undefined, headers)).body.data
    const evil = createPasskey('https://evil.example.com')
    await post(400, '/2fa/passkeys', { passkey: evil.register(await options()) }, headers)
    const passkey = device.register(await options())
    expectRecovery(await post(201, '/2fa/passkeys', { passkey }, headers))
    await post(400, '/2fa/passkeys', { passkey }, headers)
  }
  if (twoFactor.includes('totp')) {
    const setup = (await post(200, '/2fa/totp', undefined, headers)).body.data
    secret = setup.secret
    assert.match(setup.url, new RegExp(`^otpauth://totp/.*secret=${secret}&issuer=`))
    const code = totp(secret)
    await post(400, '/2fa/totp/confirm', { code: wrongCode(code) }, headers)
    // Not on until it is confirmed
    const { methods } = (await send(200, 'GET', '/auth/2fa', undefined, headers)).body.data
    assert.ok(!methods.includes('totp'))
    // The previous step, so that the current one can still be used below
    expectRecovery(await post(200, '/2fa/totp/confirm', { code: totp(secret, -1) }, headers))
    await post(409, '/2fa/totp', undefined, headers)
  }
  if (twoFactor.includes('otp')) expectRecovery(await post(200, '/2fa/otp', undefined, headers))

  /** The code went to the same place as the first factor, so it proves nothing new. */
  const sameChannel = !loginMethods.includes('password')
  const methods = ['passkey', 'totp', 'otp'].filter(
    (name) => twoFactor.includes(name) && !(name === 'otp' && sameChannel)
  )
  const start = async () => {
    const { data } = (await login(ann)).body
    assert.deepEqual(Object.keys(data), ['twoFactor'], 'no login before the second factor')
    assert.deepEqual(data.twoFactor.methods, methods)
    return data.twoFactor.token
  }
  if (!methods.length) {
    assert.ok((await login(ann)).body.data.user)
    return
  }
  const works = async (res) => {
    assert.ok(res.body.data.user)
    await send(200, 'GET', '/auth/me', undefined, credentials(res))
  }

  let token = await start()
  await post(401, '/2fa/verify', { token: 'none.x', method: 'recovery', code: 'x' })
  await post(400, '/2fa/verify', { token, method: 'magic', code: '123456' })
  await post(401, '/2fa/verify', { token, method: 'recovery', code: 'aaaaaa-aaaaaa' })

  if (twoFactor.includes('totp')) {
    const code = totp(secret)
    await post(401, '/2fa/verify', { token, method: 'totp', code: wrongCode(code) })
    await works(await post(200, '/2fa/verify', { token, method: 'totp', code }))
    token = await start()
    await post(401, '/2fa/verify', { token, method: 'totp', code })
  }
  if (methods.includes('otp')) {
    await post(200, '/2fa/verify/send-code', { token })
    const code = await nextCode(ann[main])
    await post(401, '/2fa/verify', { token, method: 'otp', code: wrongCode(code) })
    await works(await post(200, '/2fa/verify', { token, method: 'otp', code }))
    await post(401, '/2fa/verify', { token, method: 'otp', code })
    token = await start()
  } else if (twoFactor.includes('otp')) {
    // Asking for it anyway must not send a code either.
    await post(200, '/2fa/verify/send-code', { token })
    await post(401, '/2fa/verify', { token, method: 'otp', code: '123456' })
  }
  if (twoFactor.includes('passkey')) {
    const options = async () => (await post(200, '/2fa/verify/passkey-options', { token })).body.data
    const verify = (status, passkey) => post(status, '/2fa/verify', { token, method: 'passkey', passkey })
    await verify(401, device.login(await options(), 1)) // no fingerprint
    await verify(401, createPasskey().login(await options()))
    await verify(401, device.login({ challenge: 'AAAA' }))
    const passkey = device.login(await options())
    await works(await verify(200, passkey))
    token = await start()
    await verify(401, passkey)
  }

  // Recovery codes work once
  const [code, spare] = recoveryCodes
  await works(await post(200, '/2fa/verify', { token, method: 'recovery', code: code.toUpperCase() }))
  token = await start()
  await post(401, '/2fa/verify', { token, method: 'recovery', code })
  const renewed = await post(200, '/2fa/recovery-codes', { token, method: 'recovery', code: spare })
  token = await start()
  await post(401, '/2fa/verify', { token, method: 'recovery', code: recoveryCodes[2] })

  // Turn it off
  const [last] = renewed.body.data.recoveryCodes
  await works(await post(200, '/2fa/disable', { token, method: 'recovery', code: last }))
  const again = await login(ann)
  assert.ok(again.body.data.user)

  // Guessing stops, even with new logins
  if (twoFactor.includes('totp')) {
    const setup = await post(200, '/2fa/totp', undefined, credentials(again))
    const body = { code: totp(setup.body.data.secret) }
    await post(200, '/2fa/totp/confirm', body, credentials(again))
    for (let i = 0; ; i++) {
      token = (await login(ann)).body.data.twoFactor.token
      const res = await tools.call('POST', '/auth/2fa/verify', { token, method: 'totp', code: '000000' })
      if (res.status === 429) break
      assert.ok(i < 11, 'no limit for guesses')
    }
  }
}

/** Adds every login option to the project, next to what its owner changed. */
async function checkAdd(dir, { language, orm, database }, unc) {
  const envFile = path.join(dir, `src/config/env.${language}`)
  const own = "  MY_KEY: process.env.MY_KEY || '',\n"
  fs.writeFileSync(envFile, fs.readFileSync(envFile, 'utf8').replace('  APP_PORT:', `${own}  APP_PORT:`))
  unc(['add', '--identifiers', 'email,phone,username', '--login', 'password,otp',
    '--social', 'google,apple', '--2fa', 'otp,totp,passkey', '--locales', 'fr', '--force'])
  assert.ok(fs.readFileSync(envFile, 'utf8').includes(own))
  assert.ok(fs.existsSync(path.join(dir, `src/auth/passkeys.${language}`)))
  if (language === 'ts') run('npm', ['run', 'build'], dir)
  run('npm', ['run', 'lint'], dir)

  const url = databaseUrl(path.basename(dir), orm, database)
  if (!url) return
  if (orm !== 'mongoose') run('npm', ['run', 'db:migrate'], dir)
  run('npm', ['test'], dir, { TEST_DATABASE_URL: url })
}

async function checkApi(dir, { orm, database, auth, login }, port) {
  const url = databaseUrl(path.basename(dir), orm, database)
  if (!url) return
  await eraseDatabase(dir, database, url)
  // Through .env, as in a real project
  const envFile = path.join(dir, '.env')
  const settings = fs.readFileSync(envFile, 'utf8')
  fs.writeFileSync(envFile, settings.replace(/^DATABASE_URL=.*$/m, () => `DATABASE_URL=${url}`))
  if (orm !== 'mongoose') run('npm', ['run', 'db:migrate'], dir)
  await withServer(dir, url, port, async (call, getLog) => {
    if (auth !== 'none') return checkAuth(call, getLog, auth, login)
    await checkCrud(call)
    await checkFields(call)
  })
  // The tests that come with the modules
  run('npm', ['test'], dir, { TEST_DATABASE_URL: url })
}

let failed = 0
let port = 4310
const AUTHS = {
  express: ['none', 'jwt', 'session', 'passport'],
  fastify: ['none', 'jwt', 'session'],
  nest: ['none', 'jwt', 'session', 'passport']
}
const DATABASES = {
  mongoose: ['mongodb'],
  prisma: ['postgres', 'mysql', 'sqlite'],
  sequelize: ['postgres', 'mysql', 'sqlite']
}
const combinations = Object.keys(AUTHS).flatMap((framework) =>
  (framework === 'nest' ? ['ts'] : ['ts', 'js']).flatMap((language) =>
    Object.keys(DATABASES).flatMap((orm) =>
      AUTHS[framework].flatMap((auth) =>
        DATABASES[orm]
          // Only the queries differ, so the other databases run once per language.
          .filter((_, index) => !index || (framework === 'express' && auth === 'jwt'))
          .map((database) => ({ framework, language, orm, auth, database }))
      )
    )
  )
)

// Every option meets every framework, ORM and kind of auth somewhere in the list.
const LOGINS = [
  { identifiers: ['email'], loginMethods: ['password'], social: [], twoFactor: [] },
  {
    identifiers: ['email', 'phone', 'username'],
    loginMethods: ['password', 'otp'],
    social: ['google', 'apple'],
    twoFactor: ['otp', 'totp', 'passkey']
  },
  { identifiers: ['phone'], loginMethods: ['otp'], social: [], twoFactor: ['totp'] },
  { identifiers: ['email', 'username'], loginMethods: ['password'], social: ['google'], twoFactor: ['otp'] },
  { identifiers: ['email'], loginMethods: ['otp'], social: ['apple'], twoFactor: ['otp', 'passkey'] },
  { identifiers: ['email', 'phone'], loginMethods: ['otp'], social: [], twoFactor: ['passkey'] },
  { identifiers: ['phone', 'username'], loginMethods: ['password', 'otp'], social: [], twoFactor: ['otp', 'totp'] }
]
combinations
  .filter(({ auth }) => auth !== 'none')
  .forEach((combination, index) => {
    combination.login = LOGINS[forcedLogin ?? index % LOGINS.length]
  })

for (const combination of combinations) {
  const { framework, language, orm, auth, database, login } = combination
  const name = `${framework}-${language}-${orm}-${auth}-${database}`
  if (only && !name.includes(only)) continue
  const dir = path.join(root, name)
  const unc = (args, cwd = dir) => run(process.execPath, [cli, ...args], cwd)
  try {
    unc(
      ['init', name, '-y', '-w', framework, '-l', language, '-o', orm, '-a', auth, '-d', database,
        ...(login
          ? ['--identifiers', login.identifiers.join(), '--login', login.loginMethods.join(),
              '--social', login.social.join() || 'none', '--2fa', login.twoFactor.join() || 'none']
          : []),
        '--locales', 'ar'],
      root
    )
    unc(['g', 'module', 'order-items', '-f', 'name:string'])
    if (auth === 'none') {
      const fields = 'email:string,age:number:optional,active:boolean,joinedAt:date'
      unc(['g', 'module', 'users', '-f', fields])
    }
    unc(['g', 'module', 'authors', '-f', 'name:string:unique,bio:text:optional'])
    const fields =
      'title:string,body:text,price:decimal,rating:number:optional,views:int,live:boolean,' +
      'status:enum:draft/live,startsAt:date,code:string:unique:optional,tags:string[],' +
      'scores:int[]:optional,authorId:ref:authors,parentId:ref:posts:optional'
    unc(
      auth === 'none'
        ? ['g', 'module', 'posts', '-f', fields]
        : ['g', 'module', 'posts', '-f', `${fields},ownerId:ref:users`, '--protected']
    )
    if (orm === 'prisma') {
      const migrations = fs.readdirSync(path.join(dir, 'prisma/migrations'))
      assert.ok(migrations.some((folder) => folder.endsWith('_create_posts')))
    }
    if (language === 'ts') run('npm', ['run', 'build'], dir)
    run('npm', ['run', 'format'], dir)
    run('npm', ['run', 'lint'], dir)
    // A second pass checks that generating still works on formatted files.
    unc(['g', 'module', 'tags'])
    if (language === 'ts') run('npm', ['run', 'build'], dir)
    await checkApi(dir, combination, port++)
    if (auth !== 'none') await checkAdd(dir, combination, unc)
    console.log(`ok   ${name}`)
  } catch (error) {
    failed++
    console.error(`FAIL ${name}\n${error.stack}`)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}
fs.rmSync(root, { recursive: true, force: true })
process.exitCode = failed ? 1 : 0
