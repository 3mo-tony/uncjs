import fs from 'node:fs'
import path from 'node:path'

import ts from 'typescript'

import { Language, Orm } from '../types'
import { appendLineIfMissing } from './files'
import { extForLanguage } from './project-config'
import {
  getTemplatesRoot,
  renderTemplateFile,
  writeFromTemplate
} from './template'

function writeTemplateForLanguage(
  templatePath: string,
  outputPath: string,
  language: Language,
  data: Record<string, string> = {}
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

function resolveOrmTemplate(
  segments: string[],
  language: Language
): string | null {
  const root = getTemplatesRoot()
  const ext = extForLanguage(language)
  const baseName = segments[segments.length - 1]!
  const dirs = segments.slice(0, -1)

  const preferred = path.join(
    root,
    ...dirs,
    language,
    `${baseName}.${ext}.tpl`
  )
  if (fs.existsSync(preferred)) return preferred

  // shared utils live under shared/{lang}/utils/{orm}/file
  const sharedPreferred = path.join(
    root,
    'shared',
    language,
    ...dirs,
    `${baseName}.${ext}.tpl`
  )
  if (fs.existsSync(sharedPreferred)) return sharedPreferred

  const tsPath = path.join(root, ...dirs, 'ts', `${baseName}.ts.tpl`)
  if (fs.existsSync(tsPath)) return tsPath

  const sharedTs = path.join(
    root,
    'shared',
    'ts',
    ...dirs,
    `${baseName}.ts.tpl`
  )
  if (fs.existsSync(sharedTs)) return sharedTs

  const jsPath = path.join(root, ...dirs, 'js', `${baseName}.js.tpl`)
  if (fs.existsSync(jsPath)) return jsPath

  const sharedJs = path.join(
    root,
    'shared',
    'js',
    ...dirs,
    `${baseName}.js.tpl`
  )
  if (fs.existsSync(sharedJs)) return sharedJs

  return null
}

function appendExport(
  filePath: string,
  relative: string,
  language: Language
) {
  if (!fs.existsSync(filePath)) return
  let content = fs.readFileSync(filePath, 'utf8')
  const line = `export * from '${relative}'`
  if (!content.includes(relative)) {
    if (language === 'js' && content.includes('module.exports')) {
      return
    }
    if (!content.endsWith('\n')) content += '\n'
    content += `${line}\n`
    fs.writeFileSync(filePath, content, 'utf8')
  }
}

function removeIfExists(filePath: string) {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
}

/** Portable BaseService + contracts for the selected ORM. */
export function writeOrmBaseService(
  targetDir: string,
  orm: Orm,
  language: Language
) {
  const ext = extForLanguage(language)
  const serviceTpl = resolveOrmTemplate(['base-service', orm, 'base.service'], language)
  const interfaceTpl = resolveOrmTemplate(
    ['base-service', orm, 'base-service.interface'],
    language
  )

  if (!serviceTpl || !interfaceTpl) {
    throw new Error(
      `Missing base-service templates for ORM "${orm}" (${language}).`
    )
  }

  writeTemplateForLanguage(
    serviceTpl,
    path.join(targetDir, `src/services/base.service.${ext}`),
    language
  )
  writeTemplateForLanguage(
    interfaceTpl,
    path.join(targetDir, `src/contracts/base-service.interface.${ext}`),
    language
  )

  appendExport(
    path.join(targetDir, `src/services/index.${ext}`),
    './base.service',
    language
  )
  appendExport(
    path.join(targetDir, `src/contracts/index.${ext}`),
    './base-service.interface',
    language
  )
}

/**
 * ORM-specific utils:
 * - all: paginationHandler
 * - mongoose only: buildFilter + populationBuilder
 * - prisma/sequelize: no populationBuilder (include/order instead)
 */
export function writeOrmUtils(
  targetDir: string,
  orm: Orm,
  language: Language
) {
  const ext = extForLanguage(language)
  const sharedRoot = path.join(getTemplatesRoot(), 'shared')

  if (language === 'ts') {
    const paginationTypes = path.join(
      sharedRoot,
      'ts',
      'types',
      'pagination.types.ts.tpl'
    )
    if (fs.existsSync(paginationTypes)) {
      writeFromTemplate(
        paginationTypes,
        path.join(targetDir, 'src/types/pagination.types.ts'),
        {}
      )
      appendLineIfMissing(
        path.join(targetDir, 'src/types/index.ts'),
        "export * from './pagination.types'"
      )
    }
  }

  const paginationTpl = resolveOrmTemplate(
    ['utils', orm, 'paginationHandler'],
    language
  )
  if (!paginationTpl) {
    throw new Error(
      `Missing paginationHandler template for ORM "${orm}" (${language}).`
    )
  }
  writeTemplateForLanguage(
    paginationTpl,
    path.join(targetDir, `src/utils/paginationHandler.${ext}`),
    language
  )

  const utilsIndex = path.join(targetDir, `src/utils/index.${ext}`)
  const exportsToAdd = ['./paginationHandler']

  if (orm === 'mongoose') {
    const buildFilterTpl = resolveOrmTemplate(
      ['utils', 'mongoose', 'buildFilter'],
      language
    )
    const populationTpl = resolveOrmTemplate(
      ['utils', 'mongoose', 'populationBuilder'],
      language
    )
    if (!buildFilterTpl || !populationTpl) {
      throw new Error(
        `Missing mongoose buildFilter/populationBuilder templates (${language}).`
      )
    }
    writeTemplateForLanguage(
      buildFilterTpl,
      path.join(targetDir, `src/utils/buildFilter.${ext}`),
      language
    )
    writeTemplateForLanguage(
      populationTpl,
      path.join(targetDir, `src/utils/populationBuilder.${ext}`),
      language
    )
    exportsToAdd.push('./buildFilter', './populationBuilder')
  } else {
    // Ensure mongoose-only utils are not left behind when regenerating for another ORM
    removeIfExists(path.join(targetDir, `src/utils/buildFilter.${ext}`))
    removeIfExists(path.join(targetDir, `src/utils/populationBuilder.${ext}`))
    stripExport(utilsIndex, './buildFilter')
    stripExport(utilsIndex, './populationBuilder')
  }

  for (const rel of exportsToAdd) {
    appendExport(utilsIndex, rel, language)
  }
}

function writeOrmErrorMiddleware(
  targetDir: string,
  orm: Orm,
  language: Language
) {
  const ext = extForLanguage(language)
  const tpl = resolveOrmTemplate(
    ['middlewares', orm, 'error.middleware'],
    language
  )
  if (!tpl) {
    throw new Error(
      `Missing error.middleware template for ORM "${orm}" (${language}).`
    )
  }

  writeTemplateForLanguage(
    tpl,
    path.join(targetDir, `src/middlewares/error.middleware.${ext}`),
    language
  )

  appendExport(
    path.join(targetDir, `src/middlewares/index.${ext}`),
    './error.middleware',
    language
  )
}

function stripExport(filePath: string, relative: string) {
  if (!fs.existsSync(filePath)) return
  const content = fs.readFileSync(filePath, 'utf8')
  const next = content
    .split(/\r?\n/)
    .filter((line) => !line.includes(`from '${relative}'`))
    .join('\n')
  if (next !== content) fs.writeFileSync(filePath, next, 'utf8')
}

export function writeOrmArtifacts(
  targetDir: string,
  orm: Orm,
  language: Language
) {
  writeOrmBaseService(targetDir, orm, language)
  writeOrmUtils(targetDir, orm, language)
  writeOrmErrorMiddleware(targetDir, orm, language)
}
