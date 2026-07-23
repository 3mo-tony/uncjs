import { {{moduleCreateDto}} } from '@contracts'

export type Create{{moduleSingularPascal}}RequestBody = {{moduleCreateDto}}

export type Create{{moduleSingularPascal}}Response = {
  message: string
  data: unknown
}
