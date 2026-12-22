import { FieldType, ModuleField } from '../types'

const DEFAULT_FIELDS: ModuleField[] = [{ name: 'name', type: 'string' }]
const FIELD_TYPES = new Set<string>(['string', 'number', 'boolean', 'date'])

/** Matches `name:type` or `name:type:optional` (comma or whitespace separated). */
const FIELD_TOKEN_RE =
  /([A-Za-z_][\w]*)\s*:\s*(string|number|boolean|date)(?:\s*:\s*(optional))?/gi

export function parseFields(input?: string): ModuleField[] {
  if (!input?.trim()) {
    return DEFAULT_FIELDS
  }

  // PowerShell turns unquoted `a,b,c` into a space-joined string before Node sees it.
  // Match field tokens instead of only splitting on commas.
  const fields: ModuleField[] = []
  const seen = new Set<string>()

  for (const match of input.matchAll(FIELD_TOKEN_RE)) {
    const name = match[1]
    const type = match[2].toLowerCase() as FieldType
    const optional = match[3]?.toLowerCase() === 'optional'

    if (!FIELD_TYPES.has(type)) {
      throw new Error(`Unsupported field type "${match[2]}" for field "${name}"`)
    }

    if (seen.has(name)) {
      throw new Error(`Duplicate field name "${name}"`)
    }
    seen.add(name)

    fields.push({ name, type, optional })
  }

  if (fields.length === 0) {
    throw new Error(
      `Invalid fields: "${input}". Use name:type or name:type:optional (comma-separated). On PowerShell, quote the value: --fields "name:string,startsAt:date"`
    )
  }

  return fields
}

export function buildSequelizeField(field: ModuleField): string {
  const typeMap: Record<FieldType, string> = {
    string: 'DataTypes.STRING',
    number: 'DataTypes.DOUBLE',
    boolean: 'DataTypes.BOOLEAN',
    date: 'DataTypes.DATE'
  }

  const lines = [
    `    ${field.name}: {`,
    `      type: ${typeMap[field.type]},`,
    `      allowNull: ${field.optional ? 'true' : 'false'}`
  ]

  if (field.type === 'boolean' && !field.optional) {
    lines[lines.length - 1] += ','
    lines.push(`      defaultValue: false`)
  }

  lines.push(`    }`)
  return lines.join('\n')
}

export function buildMongooseField(field: ModuleField): string {
  const typeMap: Record<FieldType, string> = {
    string: 'String',
    number: 'Number',
    boolean: 'Boolean',
    date: 'Date'
  }

  const parts = [
    `type: ${typeMap[field.type]}`,
    `required: ${field.optional ? 'false' : 'true'}`
  ]

  if (field.type === 'boolean' && !field.optional) {
    parts.push('default: false')
  }

  return `    ${field.name}: { ${parts.join(', ')} }`
}

export function buildContractField(field: ModuleField): string {
  const optional = field.optional ? '?' : ''
  const typeMap: Record<FieldType, string> = {
    string: 'string',
    number: 'number',
    boolean: 'boolean',
    date: 'Date'
  }

  return `  ${field.name}${optional}: ${typeMap[field.type]}`
}

export function buildZodField(field: ModuleField): string {
  const typeMap: Record<FieldType, string> = {
    string: 'z.string()',
    number: 'z.number()',
    boolean: 'z.boolean()',
    date: 'z.coerce.date()'
  }

  const base = typeMap[field.type]
  return field.optional ? `${base}.optional()` : base
}

export function buildPrismaField(field: ModuleField): string {
  const typeMap: Record<FieldType, string> = {
    string: 'String',
    number: 'Float',
    boolean: 'Boolean',
    date: 'DateTime'
  }

  const optional = field.optional ? '?' : ''
  const defaultValue =
    field.type === 'boolean' && !field.optional ? ' @default(false)' : ''
  return `  ${field.name} ${typeMap[field.type]}${optional}${defaultValue}`
}
