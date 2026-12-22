{{contractImports}}export interface {{moduleInterface}} {
  _id?: string
  deletedAt?: Date | null
{{contractFields}}
}

export interface {{moduleCreateDto}} {
{{createDtoFields}}
}
