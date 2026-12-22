import { Module } from '@nestjs/common'

import { {{modulePascal}}Controller } from './{{moduleKebab}}.controller'
import { {{modulePascal}}Service } from './{{moduleKebab}}.service'

@Module({
  controllers: [{{modulePascal}}Controller],
  providers: [{{modulePascal}}Service],
  exports: [{{modulePascal}}Service]
})
export class {{modulePascal}}Module {}
