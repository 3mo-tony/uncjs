import { z, ZodType } from 'zod'

/** Converts a Zod schema to the JSON Schema that OpenAPI uses. */
export function toSchema(schema: ZodType) {
  const { $schema: _version, ...jsonSchema } = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
    override: ({ zodSchema, jsonSchema }) => {
      if (zodSchema._zod.def.type === 'date') {
        Object.assign(jsonSchema, { type: 'string', format: 'date-time' })
      }
    }
  })
  return jsonSchema
}

const jsonBody = (schema: ZodType) => ({
  required: true,
  content: { 'application/json': { schema: toSchema(schema) } }
})

const queryParameters = (schema: ZodType) =>
  Object.entries(toSchema(schema).properties ?? {}).map(([name, property]) => ({
    name,
    in: 'query',
    schema: property
  }))

interface Operation {
  tag: string
  summary: string
  status?: number
  body?: ZodType
  query?: ZodType
  hasId?: boolean
  isProtected?: boolean
}

export function operation(options: Operation) {
  const { tag, summary, status = 200, body, query, hasId, isProtected } = options
  const id = { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
  return {
    tags: [tag],
    summary,
    parameters: [
      ...(hasId ? [id] : []),
      ...(query ? queryParameters(query) : [])
    ],
    ...(body && { requestBody: jsonBody(body) }),
    ...(isProtected && { security: [{ login: [] }] }),
    responses: {
      [status]: { description: 'Success' },
      ...((body || query) && { 400: { description: 'Invalid input' } }),
      ...(isProtected && { 401: { description: 'Not logged in' } }),
      ...(hasId && { 404: { description: 'Not found' } })
    }
  }
}

interface Crud {
  path: string
  tag: string
  create: ZodType
  update: ZodType
  get: ZodType
  list: ZodType
  isProtected: boolean
}

export function crudPaths(options: Crud) {
  const { path, tag, create, update, get, list, isProtected } = options
  const shared = { tag, isProtected }
  return {
    [path]: {
      get: operation({ ...shared, summary: 'List', query: list }),
      post: operation({ ...shared, summary: 'Create', status: 201, body: create })
    },
    [`${path}/{id}`]: {
      get: operation({ ...shared, summary: 'Get one', hasId: true, query: get }),
      patch: operation({ ...shared, summary: 'Update', hasId: true, body: update }),
      delete: operation({ ...shared, summary: 'Delete', hasId: true, status: 204 })
    }
  }
}
