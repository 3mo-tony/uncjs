{{serviceImport}}import { {{moduleCreateDto}} } from '@contracts'
import { getDatabaseConnection } from '@loaders'

import { BaseService } from '{{baseServiceImport}}'

{{serviceDecorator}}class {{modulePascal}}Service extends BaseService<{{moduleCreateDto}}> {
  constructor() {
    const prisma = getDatabaseConnection()
    super(prisma.{{moduleCamel}}, '{{moduleSingularPascal}}'{{relationsArgument}})
  }
}
{{serviceInstance}}