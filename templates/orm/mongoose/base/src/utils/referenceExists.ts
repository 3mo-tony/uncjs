import { model } from 'mongoose'

/** MongoDB does not check references itself, so the schema does. */
export const referenceExists = (modelName: string) => ({
  validator: async (id: unknown): Promise<boolean> =>
    Boolean(await model(modelName).exists({ _id: id, deletedAt: null }))
})
