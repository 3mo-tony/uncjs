export type Get{{moduleSingularPascal}}Params = {
  id: string
}

export type Get{{moduleSingularPascal}}Response = {
  message: string
  data: unknown
}

export type GetAll{{modulePascal}}Response = {
  message: string
  data: unknown[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}
