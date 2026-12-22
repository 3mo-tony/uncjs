{{guardImport}}import { ZodValidationPipe } from '@common'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query
} from '@nestjs/common'
import {
  create{{moduleSingularPascal}}Schema,
  get{{moduleSingularPascal}}Schema,
  list{{modulePascal}}Schema,
  update{{moduleSingularPascal}}Schema
} from '@schema'
import {
  ActionToTakeIf,
  Create{{moduleSingularPascal}}RequestBody,
  ListQuery,
  Update{{moduleSingularPascal}}RequestBody
} from '@types'

import { listResponse } from '@utils'

import { {{modulePascal}}Service } from './{{moduleKebab}}.service'

{{guard}}@Controller('{{moduleKebab}}')
export class {{modulePascal}}Controller {
  constructor(private readonly {{moduleServiceName}}: {{modulePascal}}Service) {}

  @Post()
  async create(
    @Body(new ZodValidationPipe(create{{moduleSingularPascal}}Schema))
    body: Create{{moduleSingularPascal}}RequestBody
  ) {
    const data = await this.{{moduleServiceName}}.create(body)
    return { message: '{{moduleSingularPascal}} created successfully', data }
  }

  @Get()
  async getAll(
    @Query(new ZodValidationPipe(list{{modulePascal}}Schema)) query: ListQuery
  ) {
    const items = await this.{{moduleServiceName}}.list(query)
    return listResponse('{{modulePascal}} retrieved successfully', items)
  }

  @Get(':id')
  async getOne(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(get{{moduleSingularPascal}}Schema)) query: Pick<ListQuery, 'include'>
  ) {
    const data = await this.{{moduleServiceName}}.readOne({{whereId}}, {
      throwErrorIf: ActionToTakeIf.NotFound,
      ...this.{{moduleServiceName}}.withRelations(query.include)
    })
    return { message: '{{moduleSingularPascal}} retrieved successfully', data }
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(update{{moduleSingularPascal}}Schema))
    body: Update{{moduleSingularPascal}}RequestBody
  ) {
    const data = await this.{{moduleServiceName}}.update({{whereId}}, body)
    return { message: '{{moduleSingularPascal}} updated successfully', data }
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string) {
    await this.{{moduleServiceName}}.delete({{whereId}})
  }
}
