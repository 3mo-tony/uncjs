export interface ModuleNames {
  raw: string
  kebab: string
  camel: string
  pascal: string
  singularCamel: string
  singularPascal: string
  constant: string
  tableKey: string
  routePath: string
}

function toKebab(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase()
}

function toCamel(value: string): string {
  const parts = toKebab(value).split('-').filter(Boolean)
  return parts
    .map((part, index) =>
      index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)
    )
    .join('')
}

function toPascal(value: string): string {
  const camel = toCamel(value)
  return camel.charAt(0).toUpperCase() + camel.slice(1)
}

function toSingular(value: string): string {
  if (value.endsWith('ies')) {
    return value.slice(0, -3) + 'y'
  }
  if (value.endsWith('ses') || value.endsWith('xes') || value.endsWith('zes')) {
    return value.slice(0, -2)
  }
  if (value.endsWith('s') && value.length > 1) {
    return value.slice(0, -1)
  }
  return value
}

export function getModuleNames(name: string): ModuleNames {
  const kebab = toKebab(name)
  const camel = toCamel(name)
  const pascal = toPascal(name)
  const singularCamel = toSingular(camel)
  const singularPascal = toPascal(singularCamel)

  return {
    raw: name,
    kebab,
    camel,
    pascal,
    singularCamel,
    singularPascal,
    constant: kebab.replace(/-/g, '_').toUpperCase(),
    tableKey: pascal,
    routePath: `/${kebab}`
  }
}
