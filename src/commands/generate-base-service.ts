import {
  extForLanguage,
  readProjectConfig,
  resolveOrm
} from '../utils/project-config'
import { writeOrmArtifacts } from '../utils/orm-artifacts'

interface BaseServiceOptions {
  orm?: string
}

export async function generateBaseServiceCommand(options: BaseServiceOptions) {
  const cwd = process.cwd()
  const config = readProjectConfig(cwd)
  const orm = resolveOrm(options.orm, cwd)
  const language = config.language
  const ext = extForLanguage(language)

  if (config.orm !== orm && options.orm) {
    console.log(
      `Note: generating ${orm} artifacts (project ORM is ${config.orm})`
    )
  }

  writeOrmArtifacts(cwd, orm, language)

  console.log(`Generated ${orm} base service → src/services/base.service.${ext}`)
  console.log(`Generated ${orm} pagination → src/utils/paginationHandler.${ext}`)
  console.log(
    `Generated ${orm} error middleware → src/middlewares/error.middleware.${ext}`
  )
  if (orm === 'mongoose') {
    console.log(
      'Generated mongoose buildFilter + populationBuilder → src/utils/'
    )
  } else {
    console.log(
      `(skipped populationBuilder — only used with Mongoose; ${orm} uses include/order)`
    )
  }
}
