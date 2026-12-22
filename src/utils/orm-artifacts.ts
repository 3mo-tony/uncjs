import fs from 'node:fs'
import path from 'node:path'

import { Database, Language, Orm } from '../types'
import { databaseTemplateData } from './databases'
import { appendLineIfMissing, copyDirectory } from './files'
import { extForLanguage } from './project-config'
import { getTemplatesRoot, renderTemplateFile } from './template'
import { fixJsImports, toJs } from './to-js'

/** BaseService, contracts, query helpers and error mapping for the selected ORM. */
export function writeOrmArtifacts(
  targetDir: string,
  orm: Orm,
  language: Language
): void {
  const ext = extForLanguage(language)
  const templateDir = path.join(getTemplatesRoot(), 'orm', orm, 'base', 'src')

  for (const folder of ['services', 'contracts', 'utils']) {
    const outputDir = path.join(targetDir, 'src', folder)
    const indexPath = path.join(outputDir, `index.${ext}`)
    fs.mkdirSync(outputDir, { recursive: true })

    for (const file of fs.readdirSync(path.join(templateDir, folder))) {
      const name = file.replace(/\.ts$/, '')
      const source = fs.readFileSync(path.join(templateDir, folder, file), 'utf8')
      fs.writeFileSync(
        path.join(outputDir, `${name}.${ext}`),
        language === 'js' ? toJs(source, outputDir) : source,
        'utf8'
      )
      const line = `export * from './${name}'`
      appendLineIfMissing(
        indexPath,
        language === 'js' ? fixJsImports(line, outputDir) : line
      )
    }
  }
}

/** Database connection and Prisma schema. Only written once, by init. */
export function writeOrmProjectFiles(
  targetDir: string,
  orm: Orm,
  database: Database
): void {
  copyDirectory(path.join(getTemplatesRoot(), 'orm', orm, 'init'), targetDir)
  const data = databaseTemplateData(database)
  for (const file of ['src/loaders/database.loader.ts', 'prisma/schema.prisma']) {
    const filePath = path.join(targetDir, file)
    if (fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, renderTemplateFile(filePath, data), 'utf8')
    }
  }
}
