import { Model } from 'sequelize'

export interface {{moduleInterface}} {
  id: number
{{contractFields}}
}

export interface {{moduleModelInterface}} extends Model<
  {{moduleInterface}},
  {{moduleCreateDto}}
> {}

export interface {{moduleCreateDto}} {
{{createDtoFields}}
}
