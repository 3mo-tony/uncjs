import { Database, ModuleField, Orm } from '../types'
import { relationName } from './fields'
import { getModuleNames } from './naming'

export interface Target {
  /** Whether this is the User model of the auth feature */
  isAuthUser: boolean
  model: string
  modelName: string
  table: string
  prismaModel: string
  kebab: string
  singularPascal: string
  plural: string
}

export function getTarget(field: ModuleField, hasAuth: boolean): Target {
  const names = getModuleNames(field.target!)
  if (hasAuth && names.singularPascal === 'User') {
    return {
      isAuthUser: true,
      model: 'UserModel',
      modelName: 'User',
      table: 'auth_users',
      prismaModel: 'User',
      kebab: 'user',
      singularPascal: 'User',
      plural: 'users'
    }
  }
  return {
    isAuthUser: false,
    model: `${names.pascal}Model`,
    modelName: names.singularPascal,
    table: names.pascal,
    prismaModel: names.pascal,
    kebab: names.kebab,
    singularPascal: names.singularPascal,
    plural: names.camel
  }
}

const quote = (value: string) => `'${value}'`
const suffix = (field: ModuleField) => (field.optional ? '?' : '')

/** TypeScript type of a value. Decimals are strings, so no digits get lost. */
export function contractField(
  field: ModuleField,
  orm: Orm,
  isStored = false
): string {
  const types: Record<ModuleField['type'], string> = {
    string: 'string',
    text: 'string',
    number: 'number',
    int: 'number',
    decimal: 'string',
    boolean: 'boolean',
    date: 'Date',
    enum: field.values.map(quote).join(' | '),
    ref: orm === 'sequelize' ? 'number' : 'string'
  }
  // MongoDB has its own types for these
  if (isStored && orm === 'mongoose') {
    types.decimal = 'Types.Decimal128'
    types.ref = 'Types.ObjectId'
  }
  return `  ${field.name}${suffix(field)}: ${types[field.type]}${field.list ? '[]' : ''}`
}

const ID_SCHEMAS: Record<Orm, string> = {
  mongoose: 'z.string().regex(/^[0-9a-f]{24}$/i)',
  prisma: 'z.string().min(1).max(64)',
  sequelize: 'z.coerce.number().int().positive().max(2147483647)'
}

const zodEnum = (field: ModuleField) =>
  `z.enum([${field.values.map(quote).join(', ')}])`

export function zodField(field: ModuleField, orm: Orm): string {
  const schemas: Record<ModuleField['type'], string> = {
    string: 'z.string().max(255)',
    text: 'z.string().max(10000)',
    number: 'z.number()',
    int: 'z.int32()',
    decimal: 'decimalSchema',
    boolean: 'z.boolean()',
    date: 'z.coerce.date()',
    enum: zodEnum(field),
    ref: ID_SCHEMAS[orm]
  }
  let schema = schemas[field.type]
  if (field.list) schema = `z.array(${schema}).max(100)`
  if (field.optional) schema += '.optional()'
  return `  ${field.name}: ${schema}`
}

/** Fields that can be used as ?field=value. Query values always arrive as text. */
export function zodFilter(field: ModuleField, orm: Orm): string | undefined {
  if (field.list) return undefined
  const schemas: Partial<Record<ModuleField['type'], string>> = {
    string: 'z.string()',
    number: 'z.coerce.number()',
    int: 'z.coerce.number().int()',
    boolean: "z.stringbool({ truthy: ['true'], falsy: ['false'] })",
    enum: zodEnum(field),
    ref: ID_SCHEMAS[orm]
  }
  const schema = schemas[field.type]
  return schema && `  ${field.name}: ${schema}.optional()`
}

export const sortableFields = (fields: ModuleField[]) =>
  fields
    .filter(({ type, list }) => !list && !['text', 'ref'].includes(type))
    .map(({ name }) => name)

export function mongooseField(field: ModuleField, target?: Target): string {
  const types: Record<ModuleField['type'], string> = {
    string: 'String',
    text: 'String',
    number: 'Number',
    int: 'Number',
    decimal: 'Schema.Types.Decimal128',
    boolean: 'Boolean',
    date: 'Date',
    enum: 'String',
    ref: 'Schema.Types.ObjectId'
  }
  const type = types[field.type]
  const parts = [
    `type: ${field.list ? `[${type}]` : type}`,
    `required: ${!field.optional}`
  ]
  if (field.unique) {
    parts.push('unique: true')
    // A unique index would otherwise allow only one record without a value.
    if (field.optional) parts.push('sparse: true')
  }
  if (field.type === 'enum') {
    parts.push(`enum: [${field.values.map(quote).join(', ')}]`)
  }
  if (field.type === 'decimal') {
    parts.push('get: (value: unknown) => value?.toString()')
  }
  if (target) {
    parts.push(
      `ref: '${target.modelName}'`,
      ...(field.unique ? [] : ['index: true']),
      `validate: referenceExists('${target.modelName}')`
    )
  }
  return `    ${field.name}: { ${parts.join(', ')} }`
}

export function prismaField(field: ModuleField, database: Database): string {
  const mysql = database === 'mysql'
  const types: Record<ModuleField['type'], string> = {
    string: 'String',
    text: 'String',
    number: 'Float',
    int: 'Int',
    decimal: 'Decimal',
    boolean: 'Boolean',
    date: 'DateTime',
    enum: 'String',
    ref: 'String'
  }
  // MySQL and SQLite have no array columns.
  const list = field.list && (database === 'postgres' ? '[]' : 'json')
  const type = list === 'json' ? 'Json' : types[field.type]
  const attributes = [
    ...(field.unique ? ['@unique'] : []),
    ...(mysql && field.type === 'string' && !list ? ['@db.VarChar(255)'] : []),
    ...(mysql && field.type === 'text' ? ['@db.Text'] : []),
    ...(field.type === 'decimal' && database !== 'sqlite'
      ? ['@db.Decimal(19, 4)']
      : [])
  ]
  // Prisma lists are never null, just empty.
  const kind = list === '[]' ? '[]' : suffix(field)
  return ['  ' + field.name, `${type}${kind}`, ...attributes].join(' ')
}

/** Name of the list that Prisma needs on the other side of a relation. */
export const prismaBackRelation = (
  moduleCamel: string,
  field: ModuleField
): string => {
  const relation = relationName(field)
  return `${moduleCamel}As${relation[0]!.toUpperCase()}${relation.slice(1)}`
}

export function sequelizeColumn(
  field: ModuleField,
  database: Database,
  target?: Target
): string[] {
  const types: Record<ModuleField['type'], string> = {
    string: 'DataTypes.STRING',
    text: 'DataTypes.TEXT',
    number: 'DataTypes.DOUBLE',
    int: 'DataTypes.INTEGER',
    decimal: 'DataTypes.DECIMAL(19, 4)',
    boolean: 'DataTypes.BOOLEAN',
    date: 'DataTypes.DATE',
    enum: 'DataTypes.STRING',
    ref: 'DataTypes.INTEGER'
  }
  let type = types[field.type]
  if (field.list) {
    type = database === 'postgres' ? `DataTypes.ARRAY(${type})` : 'DataTypes.JSON'
  }
  return [
    `type: ${type}`,
    `allowNull: ${field.optional}`,
    ...(field.unique ? ['unique: true'] : []),
    ...(target ? [`references: { model: '${target.table}', key: 'id' }`] : [])
  ]
}

export function sequelizeModelField(
  field: ModuleField,
  database: Database,
  target?: Target
): string {
  const lines = sequelizeColumn(field, database, target)
  if (field.type === 'enum') {
    lines.push(
      `validate: { isIn: [[${field.values.map(quote).join(', ')}]] }`
    )
  }
  if (field.type === 'decimal') {
    // Drivers return decimals as text or as numbers. This makes it always text.
    lines.push(
      `get(this: Model) {\n        return this.getDataValue('${field.name}')?.toString()\n      }`
    )
  }
  return `    ${field.name}: {\n      ${lines.join(',\n      ')}\n    }`
}

export function sequelizeMigrationField(
  field: ModuleField,
  database: Database,
  target?: Target
): string {
  const lines = sequelizeColumn(field, database, target)
  if (target) lines.push("onDelete: 'RESTRICT'")
  return `    ${field.name}: {\n      ${lines.join(',\n      ')}\n    }`
}

/** Example value for the generated tests, as source code. */
export function sampleValue(field: ModuleField, target?: Target): string {
  const samples: Record<ModuleField['type'], string> = {
    string: `\`${field.name} \${unique()}\``,
    text: `'Some longer ${field.name}'`,
    number: field.unique ? 'uniqueNumber()' : '1.5',
    int: field.unique ? 'uniqueNumber()' : '3',
    decimal: field.unique ? '`${uniqueNumber()}.9999`' : "'19.9999'",
    boolean: 'true',
    date: field.unique
      ? 'new Date(uniqueNumber() * 1000).toISOString()'
      : "'2030-01-15T10:00:00.000Z'",
    enum: `'${field.values[0]}'`,
    ref: target?.isAuthUser
      ? 'app.userId'
      : `idOf(await create${target?.singularPascal}(app))`
  }
  const sample = samples[field.type]
  return field.list ? `[${sample}]` : sample
}
