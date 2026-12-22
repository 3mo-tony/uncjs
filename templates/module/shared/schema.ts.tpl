import { z } from 'zod'

import { {{schemaHelpers}} } from './query.schema'

const relations: string[] = [{{relationNames}}]

export const create{{moduleSingularPascal}}Schema = z.object({
{{zodCreateFields}}
})

export const update{{moduleSingularPascal}}Schema = create{{moduleSingularPascal}}Schema
  .partial()
  .refine((data) => Object.keys(data).length > 0)

export const get{{moduleSingularPascal}}Schema = itemSchema(relations)

export const list{{modulePascal}}Schema = listSchema([{{sortableFields}}], relations).extend({
{{zodFilters}}
})
