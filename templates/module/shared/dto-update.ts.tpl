import { {{moduleCreateDto}} } from '@contracts'

export type Update{{moduleSingularPascal}}RequestBody = Partial<{{moduleCreateDto}}>

export type Update{{moduleSingularPascal}}Params = {
  id: string
}

export type Update{{moduleSingularPascal}}Response = {
  message: string
  data: unknown
}
