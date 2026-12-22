import { {{helperImports}} } from '../helpers'
{{factoryImports}}
/** Valid input for a new record. Pass changes to try other values. */
export async function {{moduleSingularCamel}}Input({{appParam}}: TestApp, changes: object = {}) {
  return {
{{sampleFields}}{{sampleComma}}
    ...changes
  }
}

export async function create{{moduleSingularPascal}}(app: TestApp, changes: object = {}) {
  const input = await {{moduleSingularCamel}}Input(app, changes)
  const { status, body } = await app.request('POST', '{{moduleRoutePath}}', input)
  if (status !== 201) throw new Error(JSON.stringify(body))
  return body.data
}
