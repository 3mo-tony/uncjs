import { {{moduleCreateDto}} } from '@contracts'
import { getDatabaseConnection } from '@loaders'

import { BaseService } from '../services/base.service'

class {{modulePascal}}Service extends BaseService<{{moduleCreateDto}}> {
  constructor() {
    const prisma = getDatabaseConnection()
    super(prisma.{{moduleSingularCamel}}, '{{moduleSingularPascal}}')
  }
}

export const {{moduleServiceName}} = new {{modulePascal}}Service()
