import { z } from 'zod'

export const create{{moduleSingularPascal}}Schema = z.object({
{{zodCreateFields}}
})

export const update{{moduleSingularPascal}}Schema = create{{moduleSingularPascal}}Schema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  })
