import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  create{{moduleSingularPascal}},
  {{moduleSingularCamel}}Input
} from './factories/{{moduleKebab}}.factory'
import { idOf, startApp } from './helpers'

describe('{{moduleKebab}}', async () => {
  const app = await startApp()
  const url = '{{moduleRoutePath}}'

  test('creates and returns a record', async () => {
    const input = await {{moduleSingularCamel}}Input(app)
    const created = await app.request('POST', url, input)
    assert.equal(created.status, 201)

    const id = idOf(created.body.data)
    const { status, body } = await app.request('GET', `${url}/${id}`)
    assert.equal(status, 200)
    for (const [name, value] of Object.entries(input)) {
      assert.deepEqual(String(body.data[name]), String(value), name)
    }
  })

  test('lists records page by page', async () => {
    await create{{moduleSingularPascal}}(app)
    await create{{moduleSingularPascal}}(app)
    const { status, body } = await app.request('GET', `${url}?page=2&limit=1`)
    assert.equal(status, 200)
    assert.equal(body.data.length, 1)
    assert.ok(body.meta.total >= 2)
  })
{{includeTest}}
  test('updates a record', async () => {
    const id = idOf(await create{{moduleSingularPascal}}(app))
    const input = await {{moduleSingularCamel}}Input(app)
    const { status, body } = await app.request('PATCH', `${url}/${id}`, input)
    assert.equal(status, 200)
    assert.equal(String(body.data.{{firstField}}), String(input.{{firstField}}))
  })

  test('rejects invalid input', async () => {
    const id = idOf(await create{{moduleSingularPascal}}(app))
    const invalid = { {{firstField}}: { not: 'valid' } }
    const created = await app.request('POST', url, invalid)
    assert.equal(created.status, 400)
    const updated = await app.request('PATCH', `${url}/${id}`, invalid)
    assert.equal(updated.status, 400)
  })

  test('deletes a record', async () => {
    const id = idOf(await create{{moduleSingularPascal}}(app))
    const deleted = await app.request('DELETE', `${url}/${id}`)
    assert.equal(deleted.status, 204)
    assert.equal((await app.request('GET', `${url}/${id}`)).status, 404)
  })
{{loginTest}}})
