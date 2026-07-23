import fs from 'node:fs'
import path from 'node:path'

import ts from 'typescript'

import {
  buildContractField,
  buildMongooseField,
  buildPrismaField,
  buildSequelizeField,
  buildZodField,
  parseFields
} from '../utils/fields'
import {
  appendLineIfMissing,
  insertIntoObjectLiteral
} from '../utils/files'
import { getModuleNames } from '../utils/naming'
import {
  extForLanguage,
  readProjectConfig
} from '../utils/project-config'
import {
  getTemplatesRoot,
  renderTemplateFile,
  writeFromTemplate
} from '../utils/template'

interface ModuleOptions {
  fields?: string
}

function writeTemplateMaybeTranspile(
  templatePath: string,
  outputPath: string,
  data: Record<string, string>,
  language: 'ts' | 'js'
) {
  let content = renderTemplateFile(templatePath, data)
  if (language === 'js' && templatePath.endsWith('.ts.tpl')) {
    content = ts.transpileModule(content, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true
      }
    }).outputText
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, content, 'utf8')
}

function resolveModuleTemplate(
  framework: string,
  orm: string,
  language: string,
  templateName: string
): string | null {
  const root = getTemplatesRoot()
  const candidates = [
    path.join(root, 'module', framework, orm, language, templateName),
    path.join(root, 'module', framework, orm, 'ts', templateName),
    path.join(root, 'module', 'express', orm, language, templateName),
    path.join(root, 'module', 'express', orm, 'ts', templateName)
  ]
  return candidates.find((p) => fs.existsSync(p)) ?? null
}

export async function generateModuleCommand(
  name: string,
  options: ModuleOptions
) {
  const cwd = process.cwd()
  const config = readProjectConfig(cwd)
  const { orm, framework, language } = config
  const ext = extForLanguage(language)
  const names = getModuleNames(name)
  const fields = parseFields(options.fields)

  const baseServicePath = path.join(cwd, `src/services/base.service.${ext}`)
  if (!fs.existsSync(baseServicePath)) {
    throw new Error(
      'Base service not found. Run "unc generate base-service" first (or re-run init).'
    )
  }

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
    sequelizeFields: fields.map(buildSequelizeField).join(',\n'),
    mongooseFields: fields.map(buildMongooseField).join(',\n'),
    prismaFields: fields.map(buildPrismaField).join('\n'),
    contractFields: fields.map(buildContractField).join('\n'),
    createDtoFields: fields
      .map((field) => buildContractField(field).replace(/^  /, ''))
      .join('\n  '),
    zodCreateFields: fields
      .map((field) => `  ${field.name}: ${buildZodField(field)}`)
      .join(',\n')
  }

  const expressFiles = [
    ['model.ts.tpl', `src/models/${names.kebab}.model.${ext}`],
    ['service.ts.tpl', `src/services/${names.kebab}.service.${ext}`],
    ['controller.ts.tpl', `src/controllers/${names.kebab}.controller.${ext}`],
    ['routes.ts.tpl', `src/routes/${names.kebab}.routes.${ext}`],
    ['contract.ts.tpl', `src/contracts/${names.kebab}.interface.${ext}`],
    ['schema.ts.tpl', `src/schemas/${names.kebab}.schema.${ext}`],
    [
      'dto-create.ts.tpl',
      `src/types/dtos/${names.kebab}/create-${names.singularCamel}.dto.${ext}`
    ],
    [
      'dto-update.ts.tpl',
      `src/types/dtos/${names.kebab}/update-${names.singularCamel}.dto.${ext}`
    ],
    [
      'dto-get.ts.tpl',
      `src/types/dtos/${names.kebab}/get-${names.singularCamel}.dto.${ext}`
    ],
    [
      'dto-delete.ts.tpl',
      `src/types/dtos/${names.kebab}/delete-${names.singularCamel}.dto.${ext}`
    ],
    ['dto-index.ts.tpl', `src/types/dtos/${names.kebab}/index.${ext}`]
  ] as const

  const nestFiles = [
    ['module.ts.tpl', `src/${names.kebab}/${names.kebab}.module.${ext}`],
    ['service.ts.tpl', `src/${names.kebab}/${names.kebab}.service.${ext}`],
    [
      'controller.ts.tpl',
      `src/${names.kebab}/${names.kebab}.controller.${ext}`
    ],
    ['contract.ts.tpl', `src/contracts/${names.kebab}.interface.${ext}`],
    ['schema.ts.tpl', `src/schemas/${names.kebab}.schema.${ext}`],
    [
      'dto-create.ts.tpl',
      `src/types/dtos/${names.kebab}/create-${names.singularCamel}.dto.${ext}`
    ],
    [
      'dto-update.ts.tpl',
      `src/types/dtos/${names.kebab}/update-${names.singularCamel}.dto.${ext}`
    ],
    [
      'dto-get.ts.tpl',
      `src/types/dtos/${names.kebab}/get-${names.singularCamel}.dto.${ext}`
    ],
    [
      'dto-delete.ts.tpl',
      `src/types/dtos/${names.kebab}/delete-${names.singularCamel}.dto.${ext}`
    ],
    ['dto-index.ts.tpl', `src/types/dtos/${names.kebab}/index.${ext}`]
  ] as const

  const files = framework === 'nest' ? nestFiles : expressFiles
  const created: string[] = []

  for (const [templateName, outputRelativePath] of files) {
    // Prisma: model goes to schema.prisma, not a model file for nest/express the same way
    if (orm === 'prisma' && templateName === 'model.ts.tpl') {
      appendPrismaModel(cwd, templateName, templateData, framework, language)
      created.push('prisma/schema.prisma (model appended)')
      continue
    }

    if (orm === 'prisma' && templateName === 'schema.ts.tpl') {
      continue
    }

    const templatePath = resolveModuleTemplate(
      framework,
      orm,
      language,
      templateName
    )
    if (!templatePath) {
      if (templateName === 'module.ts.tpl' && framework === 'nest') {
        throw new Error(`Missing nest module template for ORM "${orm}"`)
      }
      continue
    }

    writeTemplateMaybeTranspile(
      templatePath,
      path.join(cwd, outputRelativePath),
      templateData,
      language
    )
    created.push(outputRelativePath)
  }

  if (framework === 'express') {
    if (orm !== 'prisma') {
      appendLineIfMissing(
        path.join(cwd, `src/models/index.${ext}`),
        `export * from './${names.kebab}.model'`
      )
    }
    appendLineIfMissing(
      path.join(cwd, `src/services/index.${ext}`),
      `export * from './${names.kebab}.service'`
    )
    appendLineIfMissing(
      path.join(cwd, `src/controllers/index.${ext}`),
      `export * from './${names.kebab}.controller'`
    )
  }

  appendLineIfMissing(
    path.join(cwd, `src/contracts/index.${ext}`),
    `export * from './${names.kebab}.interface'`
  )

  if (orm !== 'prisma') {
    appendLineIfMissing(
      path.join(cwd, `src/schemas/index.${ext}`),
      `export * from './${names.kebab}.schema'`
    )
  }

  appendLineIfMissing(
    path.join(cwd, `src/types/dtos/index.${ext}`),
    `export * from './${names.kebab}'`
  )

  const endpointsPath = path.join(cwd, `src/constants/endpoints.${ext}`)
  if (fs.existsSync(endpointsPath)) {
    insertIntoObjectLiteral(
      endpointsPath,
      'GENERAL_ENDPOINTS',
      names.constant,
      `'${names.routePath}'`
    )
  }

  const endpointsTpl = resolveModuleTemplate(
    framework,
    orm,
    language,
    'endpoints.ts.tpl'
  )
  if (endpointsTpl && framework === 'express') {
    writeFromTemplate(
      endpointsTpl,
      path.join(cwd, 'src/constants/endpoints.generated.ts'),
      templateData
    )
    appendModuleEndpoints(cwd, templateData, ext)
  }

  if (orm === 'sequelize') {
    const tablesPath = path.join(cwd, `src/constants/tables.${ext}`)
    if (fs.existsSync(tablesPath)) {
      insertIntoObjectLiteral(
        tablesPath,
        'Tables',
        names.tableKey,
        `'${names.pascal}'`
      )
    }
  }

  if (framework === 'express') {
    appendRouteRegistration(cwd, names, templateData, ext)
  }

  if (framework === 'nest') {
    appendNestModuleImport(cwd, names, ext)
  }

  console.log(`Generated ${framework}/${orm} module "${names.kebab}"`)
  console.log('Created:')
  for (const outputRelativePath of created) {
    console.log(`  - ${outputRelativePath}`)
  }
}

function appendPrismaModel(
  cwd: string,
  templateName: string,
  templateData: Record<string, string>,
  framework: string,
  language: string
) {
  const templatePath = resolveModuleTemplate(
    framework,
    'prisma',
    language,
    templateName
  )
  if (!templatePath) return

  const schemaPath = path.join(cwd, 'prisma/schema.prisma')
  const modelBlock = renderTemplateFile(templatePath, templateData)
  if (!fs.existsSync(schemaPath)) {
    fs.mkdirSync(path.dirname(schemaPath), { recursive: true })
    fs.writeFileSync(schemaPath, `${modelBlock}\n`, 'utf8')
    return
  }

  const current = fs.readFileSync(schemaPath, 'utf8')
  if (current.includes(`model ${templateData.modulePascal} `)) return
  fs.appendFileSync(schemaPath, `\n${modelBlock}\n`, 'utf8')
}

function appendModuleEndpoints(
  cwd: string,
  templateData: Record<string, string>,
  ext: string
): void {
  const endpointsPath = path.join(cwd, `src/constants/endpoints.${ext}`)
  const snippetPath = path.join(cwd, 'src/constants/endpoints.generated.ts')
  if (!fs.existsSync(snippetPath) || !fs.existsSync(endpointsPath)) return

  const snippet = fs.readFileSync(snippetPath, 'utf8')
  if (
    !fs
      .readFileSync(endpointsPath, 'utf8')
      .includes(`${templateData.moduleConstant}_ENDPOINTS`)
  ) {
    fs.appendFileSync(endpointsPath, `\n${snippet}\n`)
  }
  fs.unlinkSync(snippetPath)
}

function appendRouteRegistration(
  cwd: string,
  names: ReturnType<typeof getModuleNames>,
  templateData: Record<string, string>,
  ext: string
): void {
  const routesIndexPath = path.join(cwd, `src/routes/index.${ext}`)
  if (!fs.existsSync(routesIndexPath)) return

  let content = fs.readFileSync(routesIndexPath, 'utf8')
  const importLine = `import ${names.camel}Routes from './${names.kebab}.routes'`
  const mountLine = `appRouter.use(GENERAL_ENDPOINTS.${names.constant}, ${names.camel}Routes)`

  if (!content.includes(importLine)) {
    if (content.includes("from '@constants'")) {
      content = content.replace(
        /(import \{ GENERAL_ENDPOINTS \} from '@constants'\n)/,
        `$1${importLine}\n`
      )
    } else {
      content = `${importLine}\n${content}`
    }
  }

  if (!content.includes(mountLine)) {
    if (content.includes('// Mount routes')) {
      content = content.replace(/(\/\/ Mount routes\n)/, `$1${mountLine}\n`)
    } else {
      content += `\n${mountLine}\n`
    }
  }

  fs.writeFileSync(routesIndexPath, content, 'utf8')
}

function appendNestModuleImport(
  cwd: string,
  names: ReturnType<typeof getModuleNames>,
  ext: string
) {
  const appModulePath = path.join(cwd, `src/app.module.${ext}`)
  if (!fs.existsSync(appModulePath)) return

  let content = fs.readFileSync(appModulePath, 'utf8')
  const importLine = `import { ${names.pascal}Module } from './${names.kebab}/${names.kebab}.module'`
  if (!content.includes(importLine)) {
    content = `${importLine}\n${content}`
  }

  if (!content.includes(`${names.pascal}Module`)) {
    content = content.replace(
      /imports:\s*\[/,
      `imports: [${names.pascal}Module, `
    )
  }

  fs.writeFileSync(appModulePath, content, 'utf8')
}
