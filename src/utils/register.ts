import fs from 'node:fs'
import path from 'node:path'

import { Language } from '../types'
import { extForLanguage } from './project-config'
import { fixJsImports } from './to-js'

/** Mounts a router in src/routes/index (Express and Fastify). */
export function registerRoute(
  projectDir: string,
  language: Language,
  { importLine, mountLine }: { importLine: string; mountLine: string }
): void {
  const routesDir = path.join(projectDir, 'src/routes')
  const indexPath = path.join(routesDir, `index.${extForLanguage(language)}`)

  let content = fs.readFileSync(indexPath, 'utf8')
  if (content.includes(mountLine)) return

  const marker = /^([ \t]*)\/\/ Mount routes[ \t]*\r?$/m
  if (!marker.test(content)) {
    throw new Error(
      `Could not find "// Mount routes" in ${indexPath}. Add this line yourself: ${mountLine}`
    )
  }
  content = content.replace(marker, `$&\n$1${mountLine}`)

  const imports = [importLine]
  if (
    mountLine.includes('GENERAL_ENDPOINTS') &&
    !/GENERAL_ENDPOINTS[^\n]*\bfrom\b/.test(content)
  ) {
    imports.unshift("import { GENERAL_ENDPOINTS } from '@constants'")
  }
  const importBlock = imports.join('\n')

  fs.writeFileSync(
    indexPath,
    `${language === 'js' ? fixJsImports(importBlock, routesDir) : importBlock}\n${content}`,
    'utf8'
  )
}

/** Adds a module to the imports of src/app.module.ts (NestJS). */
export function registerNestModule(
  projectDir: string,
  moduleName: string,
  modulePath: string
): void {
  const appModulePath = path.join(projectDir, 'src/app.module.ts')
  const content = fs.readFileSync(appModulePath, 'utf8')
  const importLine = `import { ${moduleName} } from '${modulePath}'`
  if (content.includes(importLine)) return

  const updated = content.replace(
    /imports:\s*\[(\s*\])?/,
    (_match, emptyList?: string) =>
      `imports: [${moduleName}${emptyList ? ']' : ', '}`
  )
  fs.writeFileSync(appModulePath, `${importLine}\n${updated}`, 'utf8')
}
