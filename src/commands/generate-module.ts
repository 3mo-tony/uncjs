import fs from 'node:fs'
import path from 'node:path'

import { parseFields } from '../utils/fields'
import {
  appendLineIfMissing,
  insertIntoObjectLiteral
} from '../utils/files'
import { formatFiles, REGISTRIES } from '../utils/format'
import { nextTimestamp, migrationsDir } from '../utils/migrations'
import { getModuleNames } from '../utils/naming'
import {
  extForLanguage,
  readProjectConfig
} from '../utils/project-config'
import { runPrismaGenerate, writePrismaMigration } from '../utils/prisma'
import {
  addPrismaBackRelations,
  addSequelizeAssociations,
  fieldTemplateData,
  resolveTargets
} from '../utils/relations'
import {
  getTemplatesRoot,
  renderTemplateFile,
  serviceTemplateData
} from '../utils/template'
import { fixJsImports, toJs } from '../utils/to-js'
import { registerNestModule, registerRoute } from '../utils/register'
import { Framework, Language, Orm } from '../types'

interface ModuleOptions {
  fields?: string
  protected?: boolean
}

/** How a single record is looked up by the :id route parameter. */
const WHERE_ID: Record<Orm, string> = {
  mongoose: '{ _id: id }',
  prisma: '{ id }',
  // Anything that is not a number becomes 0, which is never used, so it gives a 404.
  sequelize: '{ where: { id: Number(id) || 0 } }'
}

const GUARDS: Record<Framework, { guardImport: string; guard: string }> = {
  express: {
    guardImport: "import { requireAuth } from '@auth'\n",
    guard: '\nrouter.use(requireAuth)\n'
  },
  fastify: {
    guardImport: "import { requireAuth } from '@auth'\n",
    guard: "  app.addHook('onRequest', requireAuth)\n\n"
  },
  nest: {
    guardImport:
      "import { AuthGuard } from '@auth'\nimport { UseGuards } from '@nestjs/common'\n",
    guard: '@UseGuards(AuthGuard)\n'
  }
}

const LOGIN_TEST = `
  test('needs a login', async () => {
    assert.equal((await app.request('GET', url, undefined, {})).status, 401)
  })
`

function renderModuleFile(
  templatePath: string,
  outputPath: string,
  data: Record<string, string>,
  language: Language
) {
  const content = renderTemplateFile(templatePath, data)
  const dir = path.dirname(outputPath)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(
    outputPath,
    language === 'js' ? toJs(content, dir) : content,
    'utf8'
  )
}

export async function generateModuleCommand(
  name: string,
  options: ModuleOptions
) {
  const cwd = process.cwd()
  const config = readProjectConfig(cwd)
  const { orm, framework, language, auth } = config
  const ext = extForLanguage(language)
  const names = getModuleNames(name)
  const fields = parseFields(options.fields)
  const srcPath = (file: string) => path.join(cwd, 'src', `${file}.${ext}`)

  if (options.protected && auth === 'none') {
    throw new Error('--protected needs a project created with --auth.')
  }
  if (auth !== 'none' && ['Auth', 'AuthToken', 'User'].includes(names.singularPascal)) {
    throw new Error(
      `"${name}" is already part of the auth feature. Extend it in src/auth instead.`
    )
  }
  if (!fs.existsSync(srcPath('schemas/query.schema'))) {
    throw new Error(
      'This project was created before unc.js 1.1.0. Create a new one with "unc init", or keep using version 1.0.'
    )
  }
  if (['base', 'query'].includes(names.kebab)) {
    throw new Error(`"${name}" is used by the project itself.`)
  }
  if (fs.existsSync(srcPath(`schemas/${names.kebab}.schema`))) {
    throw new Error(
      `Module "${names.kebab}" already exists. Edit its files, or delete them first.`
    )
  }

  const baseServicePath = path.join(cwd, `src/services/base.service.${ext}`)
  if (!fs.existsSync(baseServicePath)) {
    throw new Error(
      'Base service not found. Run "unc generate base-service" first (or re-run init).'
    )
  }

  const targets = resolveTargets(fields, names, auth !== 'none', (kebab) =>
    fs.existsSync(srcPath(`schemas/${kebab}.schema`))
  )
  const isProtected = Boolean(options.protected)
  const templateData: Record<string, string> = {
    moduleKebab: names.kebab,
    moduleCamel: names.camel,
    modulePascal: names.pascal,
    moduleSingularCamel: names.singularCamel,
    moduleSingularPascal: names.singularPascal,
    moduleConstant: names.constant,
    moduleTableKey: names.tableKey,
    moduleRoutePath: names.routePath,
    moduleModelName: `${names.pascal}Model`,
    moduleServiceName: `${names.camel}Service`,
    moduleControllerName: `${names.camel}Controller`,
    moduleCreateDto: `${names.singularPascal}CreateDTO`,
    moduleInterface: `I${names.pascal}`,
    moduleModelInterface: `I${names.pascal}Model`,
    ...fieldTemplateData(fields, targets, names, config),
    isProtected: String(isProtected),
    loginTest: isProtected ? LOGIN_TEST : '',
    whereId: WHERE_ID[orm],
    ...(isProtected ? GUARDS[framework] : { guardImport: '', guard: '' }),
    ...serviceTemplateData(framework, names.pascal, names.camel)
  }

  const dtoDir = `src/types/dtos/${names.kebab}`
  const httpFiles: [string, string][] =
    framework === 'nest'
      ? [
          ['nest/module', `src/${names.kebab}/${names.kebab}.module`],
          ['nest/controller', `src/${names.kebab}/${names.kebab}.controller`],
          [`orm/${orm}/service`, `src/${names.kebab}/${names.kebab}.service`]
        ]
      : [
          [`${framework}/routes`, `src/routes/${names.kebab}.routes`],
          [`${framework}/controller`, `src/controllers/${names.kebab}.controller`],
          [`orm/${orm}/service`, `src/services/${names.kebab}.service`]
        ]
  const files: [string, string][] = [
    ...httpFiles,
    [`orm/${orm}/contract`, `src/contracts/${names.kebab}.interface`],
    ['shared/schema', `src/schemas/${names.kebab}.schema`],
    ['shared/paths', `src/swagger/paths/${names.kebab}.paths`],
    ['shared/factory', `tests/factories/${names.kebab}.factory`],
    ['shared/test', `tests/${names.kebab}.test`],
    ['shared/dto-create', `${dtoDir}/create-${names.singularCamel}.dto`],
    ['shared/dto-update', `${dtoDir}/update-${names.singularCamel}.dto`],
    ['shared/dto-get', `${dtoDir}/get-${names.singularCamel}.dto`],
    ['shared/dto-delete', `${dtoDir}/delete-${names.singularCamel}.dto`],
    ['shared/dto-index', `${dtoDir}/index`]
  ]
  if (orm !== 'prisma') {
    files.unshift([`orm/${orm}/model`, `src/models/${names.kebab}.model`])
  }
  if (orm === 'sequelize') {
    const file = `${nextTimestamp(migrationsDir(cwd))}-create-${names.kebab}`
    files.push(['orm/sequelize/migration', `src/migrations/${file}`])
  }

  const moduleTemplates = path.join(getTemplatesRoot(), 'module')
  const created: string[] = []

  for (const [template, output] of files) {
    renderModuleFile(
      path.join(moduleTemplates, `${template}.ts.tpl`),
      path.join(cwd, `${output}.${ext}`),
      templateData,
      language
    )
    created.push(`${output}.${ext}`)
  }

  // Prisma models live in schema.prisma instead of src/models.
  if (orm === 'prisma') {
    const schemaPath = path.join(cwd, 'prisma/schema.prisma')
    const previousSchema = fs.readFileSync(schemaPath, 'utf8')
    const model = renderTemplateFile(
      path.join(moduleTemplates, 'orm/prisma/model.ts.tpl'),
      templateData
    )
    const schema = addPrismaBackRelations(
      `${previousSchema}\n${model}`,
      fields,
      targets,
      names
    )
    fs.writeFileSync(schemaPath, schema, 'utf8')
    created.push('prisma/schema.prisma (model appended)')
    const migration = writePrismaMigration(
      cwd,
      `create-${names.kebab}`,
      previousSchema
    )
    if (migration) created.push(migration)
  }

  const exports: [string, string][] = [
    ['contracts', `${names.kebab}.interface`],
    ['schemas', `${names.kebab}.schema`],
    ['swagger/paths', `${names.kebab}.paths`],
    ['types/dtos', names.kebab]
  ]
  if (orm !== 'prisma') exports.push(['models', `${names.kebab}.model`])
  if (framework !== 'nest') {
    exports.push(['services', `${names.kebab}.service`])
    exports.push(['controllers', `${names.kebab}.controller`])
  }

  for (const [folder, target] of exports) {
    const dir = path.join(cwd, 'src', folder)
    const line = `export * from './${target}'`
    appendLineIfMissing(
      path.join(dir, `index.${ext}`),
      language === 'js' ? fixJsImports(line, dir) : line
    )
  }

  if (orm === 'sequelize') {
    insertIntoObjectLiteral(
      path.join(cwd, `src/constants/tables.${ext}`),
      'Tables',
      names.tableKey,
      `'${names.pascal}'`
    )
    addSequelizeAssociations(
      srcPath('models/associations'),
      language,
      fields,
      targets,
      names
    )
  }

  if (framework === 'nest') {
    registerNestModule(
      cwd,
      `${names.pascal}Module`,
      `./${names.kebab}/${names.kebab}.module`
    )
  } else {
    const endpointsPath = path.join(cwd, `src/constants/endpoints.${ext}`)
    insertIntoObjectLiteral(
      endpointsPath,
      'GENERAL_ENDPOINTS',
      names.constant,
      `'${names.routePath}'`
    )
    if (
      !fs
        .readFileSync(endpointsPath, 'utf8')
        .includes(`const ${names.constant}_ENDPOINTS`)
    ) {
      const endpoints = renderTemplateFile(
        path.join(moduleTemplates, 'shared', 'endpoints.ts.tpl'),
        templateData
      )
      fs.appendFileSync(endpointsPath, `\n${endpoints}`)
    }
    const endpoint = `GENERAL_ENDPOINTS.${names.constant}`
    registerRoute(cwd, language, {
      importLine: `import ${names.camel}Routes from './${names.kebab}.routes'`,
      mountLine:
        framework === 'fastify'
          ? `app.register(${names.camel}Routes, { prefix: ${endpoint} })`
          : `appRouter.use(${endpoint}, ${names.camel}Routes)`
    })
  }


  if (config.prettier) formatFiles(cwd, [...created, ...REGISTRIES])
  console.log(`Generated ${framework}/${orm} module "${names.kebab}"`)
  console.log('Created:')
  for (const outputRelativePath of created) {
    console.log(`  - ${outputRelativePath}`)
  }
  if (orm === 'prisma') runPrismaGenerate(cwd)
  if (orm !== 'mongoose') {
    console.log('\nNext: create the table')
    console.log('  npm run db:migrate')
  }
}
