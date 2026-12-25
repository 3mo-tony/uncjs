import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const { parseFields } = require('../dist/utils/fields.js')
const { getModuleNames } = require('../dist/utils/naming.js')
const { nextTimestamp } = require('../dist/utils/migrations.js')

test('reads every type and option', () => {
  const fields = parseFields(
    'title:string:unique, price:decimal tags:string[]:optional,status:enum:draft|live,authorId:ref:authors'
  )
  assert.deepEqual(
    fields.map(({ name, type }) => `${name}:${type}`),
    ['title:string', 'price:decimal', 'tags:string', 'status:enum', 'authorId:ref']
  )
  assert.equal(fields[0].unique, true)
  assert.deepEqual([fields[2].list, fields[2].optional], [true, true])
  assert.deepEqual(fields[3].values, ['draft', 'live'])
  assert.equal(fields[4].target, 'authors')
})

test('refuses anything it does not understand', () => {
  for (const input of [
    'price:money', 'first-name:string', 'Name:string', 'name', 'name:string:optionl',
    'id:string', 'createdAt:date', 'limit:int', 'status:enum', 'status:enum:one',
    "status:enum:a/b'c", 'author:ref:authors', 'authorId:ref', 'prices:decimal[]',
    'live:boolean:unique', 'a:string,a:int', 'author:string,authorId:ref:authors'
  ]) {
    assert.throws(() => parseFields(input), Error, input)
  }
})

test('refuses module names that are not safe file and class names', () => {
  for (const name of ['../../evil', '123', 'my items!', '', '-a', 'a/b', 'é']) {
    assert.throws(() => getModuleNames(name), /Invalid module name/, name)
  }
  assert.equal(getModuleNames('OrderItems').kebab, 'order-items')
})

test('finds the singular', () => {
  const singular = (name) => getModuleNames(name).singularPascal
  assert.deepEqual(
    ['addresses', 'address', 'news', 'categories', 'order-items', 'people'].map(singular),
    ['Address', 'Address', 'News', 'Category', 'OrderItem', 'Person']
  )
})

test('migrations of the same second still sort in order', async () => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unc-'))
  fs.writeFileSync(path.join(dir, '29991231235959-create-a.ts'), '')
  assert.equal(nextTimestamp(dir), '30000101000000')
  fs.rmSync(dir, { recursive: true })
})

test('login options', () => {
  const { normalizeList, resolveLogin } = require('../dist/utils/project-config.js')
  const factors = ['otp', 'totp', 'passkey']
  assert.deepEqual(normalizeList('Biometrics totp', factors, '--2fa'), ['totp', 'passkey'])
  assert.deepEqual(normalizeList('none', factors, '--2fa'), [])
  assert.throws(() => normalizeList('sms', factors, '--2fa'), /Unsupported value "sms"/)

  assert.deepEqual(resolveLogin('jwt', {}), {
    identifiers: ['email'], loginMethods: ['password'], social: [], twoFactor: []
  })
  assert.throws(() => resolveLogin('none', { twoFactor: ['otp'] }), /need --auth/)
  assert.throws(() => resolveLogin('jwt', { identifiers: ['username'] }), /email or phone/)
  assert.throws(() => resolveLogin('jwt', { identifiers: ['phone'], social: ['google'] }), /needs email/)
  assert.throws(() => resolveLogin('jwt', { loginMethods: [] }), /password, otp/)
})

test('templates keep only what is on', () => {
  const { applyDirectives } = require('../dist/utils/directives.js')
  const source = 'a\n// @if x\nx\n// @if y&!z\ny\n// @else\nno y\n// @end\n// @else\nno x\n// @end\nb'
  assert.equal(applyDirectives(source, new Set(['x', 'y'])), 'a\nx\ny\nb')
  assert.equal(applyDirectives(source, new Set(['x', 'y', 'z'])), 'a\nx\nno y\nb')
  assert.equal(applyDirectives(source, new Set(['y'])), 'a\nno x\nb')
  assert.equal(applyDirectives('// @file x|y\na', new Set()), undefined)
  assert.throws(() => applyDirectives('// @if x', new Set()))
})

const create = (args, env) =>
  spawnSync(
    process.execPath,
    ['-e', "require('./dist/cli').runCreate(['', '', ...process.argv.slice(1)])", '--', ...args],
    { cwd: new URL('..', import.meta.url), env: { ...process.env, ...env }, encoding: 'utf8' }
  )

test('npm create stops when npm kept the options for itself', () => {
  const lost = create(['my-api'], { npm_config_orm: 'prisma', npm_config_yes: 'true' })
  assert.equal(lost.status, 1)
  assert.match(lost.stderr, /did not pass on --orm.*"--"/)
  assert.equal(create(['x'], { npm_config_docker: '' }).status, 1)
  assert.equal(create(['g', 'module', 'x'], { npm_config_fields: 'true' }).status, 1)
  assert.equal(create(['--version'], { npm_config_yes: 'true' }).status, 0)
})

test('npm create runs the other commands too', () => {
  assert.match(create(['add', '--help']).stdout, /Usage: create-uncjs add/)
  assert.match(create(['g', 'module', '--help']).stdout, /--fields/)
  assert.match(create(['--help']).stdout, /--framework[^]*generate module/)
})
