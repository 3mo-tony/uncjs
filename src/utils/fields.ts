import { FieldType, ModuleField } from '../types'

const DEFAULT_FIELDS: ModuleField[] = [{ name: 'name', type: 'string' }]

export function parseFields(input?: string): ModuleField[] {
  if (!input?.trim()) {
    return DEFAULT_FIELDS
  }

  return input.split(',').map((part) => {
    const trimmed = part.trim()
    const [name, type = 'string', optionalFlag] = trimmed.split(':')

    if (!name) {
      throw new Error(`Invalid field definition: "${part}"`)
    }

    const normalizedType = type as FieldType
    if (!['string', 'number', 'boolean', 'date'].includes(normalizedType)) {
      throw new Error(`Unsupported field type "${type}" for field "${name}"`)
    }

    return {
      name: name.trim(),
      type: normalizedType,
      optional: optionalFlag === 'optional'
    }
  })
}

export function buildSequelizeField(field: ModuleField): string {
  const typeMap: Record<FieldType, string> = {
    string: 'DataTypes.STRING',
    number: 'DataTypes.INTEGER',
    boolean: 'DataTypes.BOOLEAN',
    date: 'DataTypes.DATE'
  }

  const lines = [
    `    ${field.name}: {`,
    `      type: ${typeMap[field.type]},`,
    `      allowNull: ${field.optional ? 'true' : 'false'}`
  ]

  if (field.type === 'boolean' && !field.optional) {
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
    number: 'Int',
    boolean: 'Boolean',
    date: 'DateTime'
  }

  const optional = field.optional ? '?' : ''
  const defaultValue =
    field.type === 'boolean' && !field.optional ? ' @default(false)' : ''
  return `  ${field.name} ${typeMap[field.type]}${optional}${defaultValue}`
}
