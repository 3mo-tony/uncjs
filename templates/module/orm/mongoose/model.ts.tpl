import { {{moduleInterface}} } from '@contracts'
import { Schema, model } from 'mongoose'
{{modelImports}}
const {{moduleSingularCamel}}Schema = new Schema(
  {
{{mongooseFields}},
    deletedAt: { type: Date, default: null }
  },
  {
    timestamps: true,
    id: false,
    toJSON: { getters: true, virtuals: true }
  }
)
{{modelVirtuals}}
export const {{moduleModelName}} = model<{{moduleInterface}}>(
  '{{moduleSingularPascal}}',
  {{moduleSingularCamel}}Schema
)
