import { {{moduleCreateDto}}, {{moduleInterface}} } from '@contracts'
import { {{moduleModelName}} } from '@models'

import { BaseService } from './base.service'

class {{modulePascal}}Service extends BaseService<
  {{moduleInterface}},
  {{moduleCreateDto}}
> {
  constructor() {
    super({{moduleModelName}}, '{{moduleSingularPascal}}')
  }
}

export const {{moduleServiceName}} = new {{modulePascal}}Service()
