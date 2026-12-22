import fs from 'node:fs'
import path from 'node:path'

import { ProjectConfig } from '../types'
import { authFlags } from './auth'
import { applyDirectives } from './directives'
import { getTemplatesRoot, renderTemplateFile } from './template'

/** Starts the real app for the tests that come with every module. */
export function writeTestHelper(
  projectDir: string,
  { framework, language, orm, auth, login }: ProjectConfigChoices
): void {
  const entry =
    language === 'js'
      ? 'src/index.js'
      : framework === 'nest'
        ? 'dist/main.js'
        : 'dist/index.js'
  const templates = path.join(getTemplatesRoot(), 'tests')
  const helper = renderTemplateFile(path.join(templates, 'helpers.ts.tpl'), {
    entry,
    migrate:
      orm === 'mongoose'
        ? ''
        : `  execSync('npm run db:migrate', { env, stdio: 'pipe' })\n`,
    execImport: orm === 'mongoose' ? '' : 'execSync, ',
    login:
      auth === 'none'
        ? ''
        : applyDirectives(
            fs.readFileSync(path.join(templates, 'login.ts.tpl'), 'utf8'),
            authFlags(auth, login)
          )!
  })
  fs.mkdirSync(path.join(projectDir, 'tests'), { recursive: true })
  fs.writeFileSync(path.join(projectDir, 'tests/helpers.ts'), helper, 'utf8')
}

type ProjectConfigChoices = Pick<
  ProjectConfig,
  'framework' | 'language' | 'orm' | 'auth' | 'login'
>
