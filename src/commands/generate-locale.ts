import fs from 'node:fs'
import path from 'node:path'

import { normalizeLocales, writeLocales } from '../utils/locales'
import {
  extForLanguage,
  readProjectConfig,
  writeProjectConfig
} from '../utils/project-config'

export async function generateLocaleCommand(requested: string[]) {
  const cwd = process.cwd()
  const config = readProjectConfig(cwd)
  const ext = extForLanguage(config.language)
  if (!fs.existsSync(path.join(cwd, `src/utils/translate.${ext}`))) {
    throw new Error(
      'This project was created before unc.js 1.1.0, so its errors cannot be translated.'
    )
  }

  const locales = normalizeLocales([...config.locales, ...requested])
  writeLocales(cwd, locales, config.language)
  writeProjectConfig({ ...config, locales }, cwd)
  console.log(`Error messages are available in: ${locales.join(', ')}`)
}
