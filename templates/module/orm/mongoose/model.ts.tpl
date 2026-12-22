import { {{moduleInterface}} } from '@contracts'
import { Schema, model } from 'mongoose'

const {{moduleSingularCamel}}Schema = new Schema<{{moduleInterface}}>(
  {
{{mongooseFields}},
    deletedAt: { type: Date, default: null }
  },
  {
    timestamps: true
  }
)

export const {{moduleModelName}} = model<{{moduleInterface}}>(
  '{{moduleSingularPascal}}',
  {{moduleSingularCamel}}Schema
)
