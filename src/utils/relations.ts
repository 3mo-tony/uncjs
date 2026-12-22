import fs from 'node:fs'
import path from 'node:path'

import { Language, ModuleField, ProjectConfig } from '../types'
import { relationName } from './fields'
import { ModuleNames } from './naming'
import {
  contractField,
  getTarget,
  mongooseField,
  prismaBackRelation,
  prismaField,
  sampleValue,
  sequelizeMigrationField,
  sequelizeModelField,
  sortableFields,
  Target,
  zodField,
  zodFilter
} from './render-fields'
import { fixJsImports } from './to-js'

type Targets = Map<ModuleField, Target>

export function resolveTargets(
  fields: ModuleField[],
  names: ModuleNames,
  hasAuth: boolean,
  moduleExists: (kebab: string) => boolean
): Targets {
  const targets: Targets = new Map()
  for (const field of fields) {
    if (field.type !== 'ref') continue
    const target = getTarget(field, hasAuth)
    const isSelf = target.kebab === names.kebab
    if (isSelf && !field.optional) {
      throw new Error(
        `"${field.name}" refers to its own module, so it must be optional. Otherwise the first record could never be created.`
      )
    }
    if (!isSelf && !target.isAuthUser && !moduleExists(target.kebab)) {
      throw new Error(
        `"${field.name}" refers to the module "${target.kebab}", which does not exist. Generate it first, or check the spelling.`
      )
    }
    targets.set(field, target)
  }
  if ([...targets.values()].filter(({ kebab }) => kebab === names.kebab).length === fields.length) {
    throw new Error('Add at least one field besides the references to the module itself.')
  }
  return targets
}

const lines = (values: string[], indent = '') =>
  values.map((value) => `${indent}${value}\n`).join('')

const includeTest = (names: ModuleNames, relation: string) => `
  test('includes related records', async () => {
    const id = idOf(await create${names.singularPascal}(app))
    const { status, body } = await app.request(
      'GET',
      \`\${url}/\${id}?include=${relation}\`
    )
    assert.equal(status, 200)
    assert.equal(
      String(idOf(body.data.${relation})),
      String(body.data.${relation}Id)
    )
  })
`

/** Everything in the module templates that depends on the fields. */
export function fieldTemplateData(
  fields: ModuleField[],
  targets: Targets,
  names: ModuleNames,
  { orm, database }: ProjectConfig
): Record<string, string> {
  const refs = [...targets.entries()]
  const relations = refs.map(([field, target]) => {
    const name = relationName(field)
    // Other users' emails and roles are nobody's business.
    const isUser = target.isAuthUser
    const options = {
      mongoose: `{ path: '${name}'${isUser ? ", select: 'name'" : ''} }`,
      prisma: isUser ? '{ select: { id: true, name: true } }' : 'true',
      sequelize: `{ association: '${name}'${isUser ? ", attributes: ['id', 'name']" : ''} }`
    }
    return `${name}: ${options[orm]}`
  })
  const indexed = refs.filter(([field]) => !field.unique)

  // The test creates a record, so optional references to the module itself are left out.
  const samples = fields.filter(
    (field) => targets.get(field)?.kebab !== names.kebab
  )
  const factories = [
    ...new Map(
      samples
        .map((field) => targets.get(field))
        .filter((target) => target && !target.isAuthUser)
        .map((target) => [
          target!.kebab,
          `import { create${target!.singularPascal} } from './${target!.kebab}.factory'`
        ])
    ).values()
  ]
  const values = samples.map(
    (field) => `    ${field.name}: ${sampleValue(field, targets.get(field))}`
  )
  const helpers = ['idOf', 'TestApp', 'unique', 'uniqueNumber'].filter(
    (helper) =>
      helper === 'TestApp' || values.some((value) => value.includes(`${helper}(`))
  )

  const included = samples.find((field) => targets.has(field))

  return {
    contractImports: fields.some(({ type }) => ['decimal', 'ref'].includes(type))
      ? "import { Types } from 'mongoose'\n\n"
      : '',
    contractFields: fields
      .map((field) => contractField(field, orm, true))
      .join('\n'),
    createDtoFields: fields
      .map((field) => contractField(field, orm))
      .join('\n'),
    zodCreateFields: fields.map((field) => zodField(field, orm)).join(',\n'),
    zodFilters: fields
      .map((field) => zodFilter(field, orm))
      .filter(Boolean)
      .join(',\n'),
    schemaHelpers: [
      ...(fields.some(({ type }) => type === 'decimal') ? ['decimalSchema'] : []),
      'itemSchema',
      'listSchema'
    ].join(', '),
    relationNames: refs
      .map(([field]) => `'${relationName(field)}'`)
      .join(', '),
    sortableFields: [...sortableFields(fields), 'createdAt', 'updatedAt']
      .map((name) => `'${name}'`)
      .join(', '),
    relationsArgument: relations.length
      ? `, {\n      ${relations.join(',\n      ')}\n    }`
      : '',
    mongooseFields: fields
      .map((field) => mongooseField(field, targets.get(field)))
      .join(',\n'),
    modelImports: refs.length
      ? "\nimport { referenceExists } from '@utils'\n"
      : '',
    modelVirtuals: refs
      .map(
        ([field, target]) =>
          `\n${names.singularCamel}Schema.virtual('${relationName(field)}', {\n  ref: '${target.modelName}',\n  localField: '${field.name}',\n  foreignField: '_id',\n  justOne: true\n})\n`
      )
      .join(''),
    sequelizeFields: fields
      .map((field) => sequelizeModelField(field, database, targets.get(field)))
      .join(',\n'),
    sequelizeImports: fields.some(({ type }) => type === 'decimal')
      ? 'DataTypes, Model'
      : 'DataTypes',
    migrationFields: fields
      .map((field) =>
        sequelizeMigrationField(field, database, targets.get(field))
      )
      .join(',\n'),
    migrationIndexes: lines(
      indexed.map(
        ([field]) =>
          `await queryInterface.addIndex('${names.tableKey}', ['${field.name}'])`
      ),
      '  '
    ),
    prismaFields: fields
      .flatMap((field) => {
        const target = targets.get(field)
        const column = prismaField(field, database)
        if (!target) return [column]
        const name = prismaBackRelation(names.camel, field)
        return [
          column,
          `  ${relationName(field)} ${target.prismaModel}${field.optional ? '?' : ''} @relation("${name}", fields: [${field.name}], references: [id], onDelete: Restrict)`
        ]
      })
      .join('\n'),
    prismaIndexes: indexed
      .map(([field]) => `\n  @@index([${field.name}])`)
      .join(''),
    factoryImports: lines(factories),
    helperImports: helpers.join(', '),
    sampleFields: values.join(',\n'),
    firstField: samples[0]!.name,
    // Unused parameters start with an underscore.
    appParam: values.some((value) => /\bapp\b/.test(value)) ? 'app' : '_app',
    sampleComma: values.length ? ',' : '',
    includeTest: included ? includeTest(names, relationName(included)) : ''
  }
}

/** Prisma wants every relation to be named on both sides. */
export function addPrismaBackRelations(
  schema: string,
  fields: ModuleField[],
  targets: Targets,
  names: ModuleNames
): string {
  for (const [field, { prismaModel }] of targets) {
    const name = prismaBackRelation(names.camel, field)
    const model = new RegExp(`(\\nmodel ${prismaModel} \\{[^}]*?)(\\n\\s*\\n\\s*@@|\\n\\s*@@|\\n\\})`)
    if (!model.test(schema)) {
      throw new Error(`Could not find model ${prismaModel} in schema.prisma`)
    }
    schema = schema.replace(
      model,
      `$1\n  ${name} ${names.pascal}${field.unique ? '?' : '[]'} @relation("${name}")$2`
    )
  }
  return schema
}

export function addSequelizeAssociations(
  filePath: string,
  language: Language,
  fields: ModuleField[],
  targets: Targets,
  names: ModuleNames
): void {
  if (!targets.size) return

  const own = `${names.pascal}Model`
  const calls = [...targets].map(
    ([field, { model }]) =>
      `  ${own}.belongsTo(${model}, {\n    as: '${relationName(field)}',\n    foreignKey: '${field.name}'\n  })\n`
  )
  const content = fs.readFileSync(filePath, 'utf8')
  const missing = [own, ...[...targets.values()].map(({ model }) => model)]
    .filter((model, index, all) => all.indexOf(model) === index)
    .filter((model) => !content.includes(`import { ${model} }`))
    .map((model) => `import { ${model} } from '@models'\n`)
    .join('')
  const imports =
    language === 'js' ? fixJsImports(missing, path.dirname(filePath)) : missing

  const end = content.lastIndexOf('}')
  fs.writeFileSync(
    filePath,
    `${imports}${content.slice(0, end)}${calls.join('')}${content.slice(end)}`,
    'utf8'
  )
}
