import { z } from 'zod'

/** Prices and other exact numbers. Accepts 19.99 or "19.99" and keeps it as text. */
export const decimalSchema = z
  .union([z.string(), z.number()])
  .transform(String)
  .pipe(z.string().regex(/^-?\d{1,15}(\.\d{1,4})?$/))

/** ?include=author,category */
const includeShape = (relations: string[]) => ({
  include: z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.enum(relations)))
    .optional()
})

export function itemSchema(relations: string[]) {
  const shape = relations.length ? includeShape(relations) : {}
  return z.object(shape as ReturnType<typeof includeShape>)
}

/** ?page=2&limit=20&sort=-createdAt (a dash sorts from high to low) */
export function listSchema(sortable: string[], relations: string[]) {
  return itemSchema(relations).extend({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z
      .enum(sortable.flatMap((field) => [field, `-${field}`]))
      .default('-createdAt')
  })
}
