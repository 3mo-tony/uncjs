import { Tables } from '@constants'
import { {{moduleCreateDto}}, {{moduleModelInterface}} } from '@contracts'
import { {{moduleModelName}} } from '@models'

import { BaseService } from './base.service'

class {{modulePascal}}Service extends BaseService<
  {{moduleModelInterface}},
  {{moduleCreateDto}}
> {
  constructor() {
    super({{moduleModelName}}, Tables.{{moduleTableKey}})
  }
}

export const {{moduleServiceName}} = new {{modulePascal}}Service()
