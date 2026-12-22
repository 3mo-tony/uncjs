// Scaffolds every framework, language, ORM and auth combination and checks that it works.
// Pass part of a name to run fewer, for example: node scripts/smoke.mjs nest-ts-prisma
// Set TEST_POSTGRES_URL and TEST_MONGO_URL to empty scratch databases to also run the APIs.
import { spawn, spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const cli = path.resolve('dist/index.js')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uncjs-smoke-'))
const postgresUrl = process.env.TEST_POSTGRES_URL
const mongoUrl = process.env.TEST_MONGO_URL
const only = process.argv[2]
const win = process.platform === 'win32'

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout: 180_000,
    shell: win && command !== process.execPath
  })
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`
    )
  }
}

// Neither ORM creates tables here: Sequelize has no migrations and Prisma's are interactive.
const USERS_TABLE = {
  sequelize: `drop table if exists "Users"; create table "Users" (
    id serial primary key, email text not null, age float8, active boolean not null,
    "joinedAt" timestamptz not null, "createdAt" timestamptz, "updatedAt" timestamptz)`,
  prisma: `drop table if exists users; create table users (
    id text primary key, email text not null, age float8, active boolean not null,
    "joinedAt" timestamp not null, "createdAt" timestamp not null default now(),
    "updatedAt" timestamp not null, "deletedAt" timestamp)`
}
const AUTH_TABLES = `
  create table auth_users (id text primary key, name text not null,
    email text not null unique, "passwordHash" text not null,
    role text not null default 'user', "emailVerifiedAt" timestamp,
    "createdAt" timestamp not null default now(), "updatedAt" timestamp not null);
  create table auth_tokens (id text primary key, type text not null,
    "tokenHash" text not null unique,
    "userId" text not null references auth_users on delete cascade,
    "expiresAt" timestamp not null, "createdAt" timestamp not null default now())`

async function runSql(dir, sql) {
  const { Client } = createRequire(path.join(dir, 'package.json'))('pg')
  const db = new Client({ connectionString: postgresUrl })
  await db.connect()
  try {
    await db.query(sql)
  } finally {
    await db.end()
  }
}

async function withServer(dir, orm, port, check) {
  const databaseUrl =
    orm === 'mongoose' ? `${mongoUrl}/${path.basename(dir)}-${Date.now()}` : postgresUrl
  const server = spawn('npm', ['start'], {
    cwd: dir,
    shell: win,
    detached: !win,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      APP_PORT: String(port),
      AUTH_REQUESTS_PER_MINUTE: '40'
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
  const large = await call('POST', '/order-items', { name: 'x'.repeat(2_000_000) })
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

async function checkAuth(call, getLog, auth) {
  const session = auth === 'session'
  // What a client sends back after logging in
  const credentials = (res) =>
    session
      ? { cookie: res.cookie.split(';')[0] }
      : { authorization: `Bearer ${res.body.data.accessToken}` }
  const send = async (status, method, url, body, headers) => {
    const res = await call(method, url, body, headers)
    assert.equal(res.status, status, `${method} ${url}: ${JSON.stringify(res.body)}`)
    assert.ok(!JSON.stringify(res.body ?? '').includes('passwordHash'))
    return res
  }
  const post = (status, url, body, headers) =>
    send(status, 'POST', `/auth${url}`, body, headers)
  const me = (status, headers) => send(status, 'GET', '/auth/me', undefined, headers)
  const emailedToken = async (page, count) => {
    const pattern = new RegExp(`${page}\\?token=([\\w-]+)`, 'g')
    for (let i = 0; i < 40; i++) {
      const found = [...getLog().matchAll(pattern)]
      if (found.length >= count) return found.at(-1)[1]
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    throw new Error(`No ${page} email`)
  }
  const login = { email: 'a@b.co', password: 'first password' }

  // Register
  await post(400, '/register', { ...login, name: 'Ann', password: 'short' })
  await post(400, '/register', login)
  const registered = await post(201, '/register', {
    name: ' Ann ',
    email: ' A@B.co ',
    password: login.password,
    role: 'admin',
    emailVerifiedAt: '2026-01-01'
  })
  const { id, createdAt, ...user } = registered.body.data.user
  assert.ok(id && createdAt)
  assert.deepEqual(user, {
    name: 'Ann',
    email: 'a@b.co',
    role: 'user',
    emailVerified: false
  })
  await post(409, '/register', { ...login, name: 'Eve' })

  // Log in
  const wrong = await post(401, '/login', { ...login, password: 'nope' })
  assert.equal(wrong.body.code, 'wrongCredentials')
  const unknown = await post(401, '/login', { ...login, email: 'x@b.co' })
  assert.deepEqual(unknown.body, wrong.body, 'must not reveal which emails exist')
  const injection = { email: { $ne: null }, password: { $ne: null } }
  await post(400, '/login', injection)
  const query = new URLSearchParams(login)
  await post(400, `/login?${query}`, {})
  const first = await post(200, '/login', login)
  if (session) {
    assert.match(first.cookie, /HttpOnly; SameSite=Lax/)
    const token = credentials(first).cookie.split('=')[1]
    assert.ok(!JSON.stringify(first.body).includes(token))
  }

  // Generated with --protected
  await send(401, 'GET', '/notes')
  const fake = { cookie: 'session=x', authorization: 'Bearer x' }
  await send(401, 'GET', '/notes', undefined, fake)
  await send(401, 'POST', '/notes', {})
  await send(200, 'GET', '/notes', undefined, credentials(first))
  await send(200, 'GET', '/order-items')

  // Profile
  await me(401)
  await send(400, 'PATCH', '/auth/me', { name: '' }, credentials(first))
  const patch = { name: 'Anna', role: 'admin', email: 'z@b.co' }
  const updated = await send(200, 'PATCH', '/auth/me', patch, credentials(first))
  assert.equal(updated.body.data.name, 'Anna')
  assert.equal(updated.body.data.role, 'user')
  assert.equal(updated.body.data.email, 'a@b.co')

  // Verify the email address
  const verification = await emailedToken('verify-email', 1)
  await post(400, '/reset-password', { token: verification, newPassword: 'long enough' })
  await post(400, '/verify-email', { token: 'x' })
  await post(200, '/verify-email', { token: verification })
  await post(400, '/verify-email', { token: verification })
  assert.equal((await me(200, credentials(first))).body.data.emailVerified, true)
  await post(200, '/resend-verification', undefined, credentials(first))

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
  const isLoggedOut = (res) =>
    session
      ? me(401, credentials(res))
      : post(401, '/refresh', { refreshToken: res.body.data.refreshToken })

  // Change the password
  const change = { currentPassword: login.password, newPassword: 'second password' }
  await post(401, '/change-password', change)
  const bad = { ...change, currentPassword: 'nope' }
  await post(401, '/change-password', bad, credentials(current))
  const changed = await post(200, '/change-password', change, credentials(current))
  await post(401, '/login', login)
  await isLoggedOut(current)

  // Reset a forgotten password
  const known = await post(200, '/forgot-password', { email: login.email })
  const other = await post(200, '/forgot-password', { email: 'x@b.co' })
  assert.deepEqual(known.body, other.body, 'must not reveal which emails exist')
  const reset = { token: await emailedToken('reset-password', 1), newPassword: 'third password' }
  await post(400, '/verify-email', { token: reset.token })
  await post(200, '/reset-password', reset)
  await post(400, '/reset-password', reset)
  await isLoggedOut(changed)

  // Log out
  const last = { ...login, password: reset.newPassword }
  const a = await post(200, '/login', last)
  const b = await post(200, '/login', last)
  const logoutBody = session ? undefined : { refreshToken: a.body.data.refreshToken }
  const out = await post(204, '/logout', logoutBody, credentials(a))
  if (session) assert.match(out.cookie, /Max-Age=0/)
  await isLoggedOut(a)
  await post(204, '/logout-all', undefined, credentials(b))
  await isLoggedOut(b)

  // Rate limit, which a forged X-Forwarded-For must not avoid
  for (let i = 0; ; i++) {
    const headers = { 'x-forwarded-for': `10.0.0.${i}`, 'accept-language': 'ar' }
    const res = await call('POST', '/auth/verify-email', { token: 'x' }, headers)
    if (res.status === 429) {
      assert.equal(res.body.code, 'tooManyRequests')
      break
    }
    assert.ok(i < 40, 'no rate limit')
  }
}

async function checkApi(dir, orm, auth, port) {
  if (orm !== 'mongoose') {
    const timestamps =
      '"createdAt" timestamptz, "updatedAt" timestamptz, "deletedAt" timestamptz'
    await runSql(
      dir,
      `drop table if exists auth_tokens, auth_users, "Notes", "OrderItems", notes, "order-items" cascade;
       create table "Notes" (id serial primary key, name text, ${timestamps});
       create table "OrderItems" (id serial primary key, name text, ${timestamps});
       create table notes (id text primary key, name text, ${timestamps});
       create table "order-items" (id text primary key, name text, ${timestamps});`
    )
    if (auth === 'none') await runSql(dir, USERS_TABLE[orm])
    else await runSql(
      dir,
      orm === 'prisma'
        ? AUTH_TABLES
        : fs.readFileSync(path.join(dir, 'migrations/001-auth.sql'), 'utf8')
    )
  }
  return withServer(dir, orm, port, (call, getLog) =>
    auth === 'none' ? checkCrud(call) : checkAuth(call, getLog, auth)
  )
}

let failed = 0
let port = 4310
const AUTHS = {
  express: ['none', 'jwt', 'session', 'passport'],
  fastify: ['none', 'jwt', 'session'],
  nest: ['none', 'jwt', 'session', 'passport']
}
const combinations = Object.keys(AUTHS).flatMap((framework) =>
  (framework === 'nest' ? ['ts'] : ['ts', 'js']).flatMap((language) =>
    ['mongoose', 'prisma', 'sequelize'].flatMap((orm) =>
      AUTHS[framework].map((auth) => [framework, language, orm, auth])
    )
  )
)

for (const [framework, language, orm, auth] of combinations) {
  const name = `${framework}-${language}-${orm}-${auth}`
  if (only && !name.includes(only)) continue
  const dir = path.join(root, name)
  const unc = (args, cwd = dir) => run(process.execPath, [cli, ...args], cwd)
  try {
    unc(
      ['init', name, '-y', '-w', framework, '-l', language, '-o', orm, '-a', auth,
        '--locales', 'ar'],
      root
    )
    unc(['g', 'module', 'order-items', '-f', 'name:string'])
    if (auth === 'none') {
      const fields = 'email:string,age:number:optional,active:boolean,joinedAt:date'
      unc(['g', 'module', 'users', '-f', fields])
    } else {
      unc(['g', 'module', 'notes', '-f', 'name:string', '--protected'])
    }
    if (language === 'ts') run('npm', ['run', 'build'], dir)
    run('npm', ['run', 'format'], dir)
    run('npm', ['run', 'lint'], dir)
    // A second pass checks that generating still works on formatted files.
    unc(['g', 'module', 'tags'])
    if (language === 'ts') run('npm', ['run', 'build'], dir)
    if (orm === 'mongoose' ? mongoUrl : postgresUrl) {
      await checkApi(dir, orm, auth, port++)
    }
    console.log(`ok   ${name}`)
  } catch (error) {
    failed++
    console.error(`FAIL ${name}\n${error.stack}`)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
fs.rmSync(root, { recursive: true, force: true })
process.exitCode = failed ? 1 : 0
