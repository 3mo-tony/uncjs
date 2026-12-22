{{serviceImport}}import { Tables } from '@constants'
import { {{moduleCreateDto}}, {{moduleModelInterface}} } from '@contracts'
import { {{moduleModelName}} } from '@models'

import { BaseService } from '{{baseServiceImport}}'

{{serviceDecorator}}class {{modulePascal}}Service extends BaseService<
  {{moduleModelInterface}},
  {{moduleCreateDto}}
> {
  constructor() {
    super({{moduleModelName}}, Tables.{{moduleTableKey}}{{relationsArgument}})
  }
}
{{serviceInstance}}