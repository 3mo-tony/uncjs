import { Injectable, PipeTransform } from '@nestjs/common'
import { ZodType } from 'zod'

import { validateBody } from '@utils'

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown) {
    return validateBody(this.schema, value)
  }
}
