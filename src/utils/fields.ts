import { ModuleField, ScalarType } from '../types'

const SCALARS: ScalarType[] = [
  'string',
  'text',
  'number',
  'int',
  'decimal',
  'boolean',
  'date'
]
const LISTS: ScalarType[] = ['string', 'number', 'int', 'boolean']
const TYPES_HELP = `${SCALARS.join(', ')}, enum:a/b/c, or ref:module`

/** Added to every module, or used by the list query, the ORMs or JavaScript itself. */
const RESERVED = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'deletedAt',
  'page',
  'limit',
  'sort',
  'include',
  'constructor',
  'prototype',
  'collection',
  'dataValues',
  'errors',
  'get',
  'init',
  'isNew',
  'model',
  'save',
  'schema',
  'sequelize',
  'set',
  'toJSON',
  'toObject',
  'update',
  'validate'
])

function parseField(token: string): ModuleField {
  const [name = '', rawType = '', ...rest] = token.split(':')
  const fail = (reason: string): never => {
    throw new Error(`Invalid field "${token}": ${reason}`)
  }

  if (!/^[a-z][A-Za-z0-9]*$/.test(name)) {
    fail('names are camelCase letters and digits, such as startsAt')
  }
  if (RESERVED.has(name)) fail(`"${name}" is reserved`)

  const list = rawType.endsWith('[]')
  const type = rawType.replace(/\[\]$/, '').toLowerCase() as ModuleField['type']
  const field: ModuleField = {
    name,
    type,
    list,
    optional: false,
    unique: false,
    values: []
  }

  if (type === 'enum') {
    const values = (rest.shift() ?? '').split(/[/|]/).filter(Boolean)
    if (values.length < 2) fail('list the values, such as status:enum:draft/live')
    if (!values.every((value) => /^[\w-]+$/.test(value))) {
      fail('enum values may only contain letters, digits, - and _')
    }
    field.values = [...new Set(values)]
  } else if (type === 'ref') {
    field.target = rest.shift() || fail('name the module, such as authorId:ref:users')
    if (!/^[a-z]\w*Id$/.test(name)) {
      fail('names of references end in Id, such as authorId')
    }
  } else if (!SCALARS.includes(type)) {
    fail(`unknown type "${rawType}". Use ${TYPES_HELP}`)
  }
  if (list && !LISTS.includes(type as ScalarType)) {
    fail(`lists can only contain ${LISTS.join(', ')}`)
  }

  for (const modifier of rest) {
    if (modifier === 'optional') field.optional = true
    else if (modifier === 'unique') field.unique = true
    else fail(`unknown option "${modifier}". Use optional or unique`)
  }
  if (field.unique && (list || ['text', 'boolean'].includes(type))) {
    fail(`${list ? 'lists' : type} cannot be unique`)
  }
  return field
}

/** Fields are separated by commas or spaces (PowerShell turns unquoted commas into spaces). */
export function parseFields(input?: string): ModuleField[] {
  const tokens = (input ?? '')
    .replace(/\s*:\s*/g, ':')
    .split(/[\s,]+/)
    .filter(Boolean)
  const fields = (tokens.length ? tokens : ['name:string']).map(parseField)

  const names = fields.flatMap((field) =>
    field.type === 'ref' ? [field.name, relationName(field)] : [field.name]
  )
  const duplicate = names.find((name, index) => names.indexOf(name) !== index)
  if (duplicate) throw new Error(`Duplicate field name "${duplicate}"`)
  return fields
}

/** authorId -> author */
export const relationName = (field: ModuleField): string =>
  field.name.replace(/Id$/, '')
