import fs from 'node:fs'
import path from 'node:path'

import { Language, Locale, LOCALES } from '../types'
import { extForLanguage } from './project-config'
import { getTemplatesRoot } from './template'
import { toJs } from './to-js'

/** Accepts "es,fr" or "es fr" (PowerShell turns commas into spaces). English is always included. */
export function normalizeLocales(value: string | string[]): Locale[] {
  const requested = [value]
    .flat()
    .join(',')
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
  for (const locale of requested) {
    if (!LOCALES.includes(locale as Locale)) {
      throw new Error(
        `Unsupported locale "${locale}". Use ${LOCALES.map((l) => `"${l}"`).join(', ')}.`
      )
    }
  }
  return LOCALES.filter((l) => l === 'en' || requested.includes(l))
}

/** Adds missing translation files and lists every file in src/locales in its index. */
export function writeLocales(
  projectDir: string,
  locales: Locale[],
  language: Language
): void {
  const dir = path.join(projectDir, 'src/locales')
  const ext = extForLanguage(language)
  const write = (name: string, source: string) =>
    fs.writeFileSync(
      path.join(dir, `${name}.${ext}`),
      language === 'js' ? toJs(source, dir) : source,
      'utf8'
    )

  fs.mkdirSync(dir, { recursive: true })
  for (const locale of locales) {
    if (fs.existsSync(path.join(dir, `${locale}.${ext}`))) continue
    const template = path.join(getTemplatesRoot(), 'locales', `${locale}.ts`)
    write(locale, fs.readFileSync(template, 'utf8'))
  }

  // Includes languages the user added by hand.
  const names = fs
    .readdirSync(dir)
    .map((file) => path.parse(file))
    .filter((file) => file.ext === `.${ext}` && /^[a-z]{2}$/.test(file.name))
    .map((file) => file.name)
    .sort()
  write(
    'index',
    `import { ${names.map((n) => `${n} as ${n}Rules`).join(', ')} } from 'zod/locales'

${names.map((n) => `import * as ${n} from './${n}'`).join('\n')}

/** Error messages by language. "validation" comes from Zod. */
export const locales = {
${names.map((n) => `  ${n}: { ...${n}, validation: ${n}Rules().localeError }`).join(',\n')}
}

export type Locale = keyof typeof locales

/** Used when the client asks for no language, or for one that is not listed. */
export const defaultLocale: Locale = 'en'
`
  )
}
