import { Module } from '@nestjs/common'

import { {{modulePascal}}Controller } from './{{moduleKebab}}.controller'
import { {{moduleServiceName}} } from './{{moduleKebab}}.service'

@Module({
  controllers: [{{modulePascal}}Controller],
  providers: [{ provide: '{{moduleServiceName}}', useValue: {{moduleServiceName}} }],
  exports: ['{{moduleServiceName}}']
})
export class {{modulePascal}}Module {}
