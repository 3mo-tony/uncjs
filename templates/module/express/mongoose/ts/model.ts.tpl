import { {{moduleInterface}} } from '@contracts'
import { Schema, model } from 'mongoose'

const {{moduleSingularCamel}}Schema = new Schema<{{moduleInterface}}>(
  {
{{mongooseFields}}
  },
  {
    timestamps: true
  }
)

export const {{moduleModelName}} = model<{{moduleInterface}}>(
  '{{moduleSingularPascal}}',
  {{moduleSingularCamel}}Schema
)
