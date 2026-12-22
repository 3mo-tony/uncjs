{{serviceImport}}import { {{moduleCreateDto}}, {{moduleInterface}} } from '@contracts'
import { {{moduleModelName}} } from '@models'

import { BaseService } from '{{baseServiceImport}}'

{{serviceDecorator}}class {{modulePascal}}Service extends BaseService<
  {{moduleInterface}},
  {{moduleCreateDto}}
> {
  constructor() {
    super({{moduleModelName}}, '{{moduleSingularPascal}}'{{relationsArgument}})
  }
}
{{serviceInstance}}