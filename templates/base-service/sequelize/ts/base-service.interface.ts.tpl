import { ActionToTakeIfType, SortOrder } from '@types'
import { IncludeOptions, Order, Transaction } from 'sequelize'

interface CommonFindExtraConfig {
  populateFields?: (IncludeOptions | string)[]
  sort?: Order
  select?: string
  includeDeleted?: boolean
  transaction?: Transaction
}

export interface FindAllExtraConfig extends CommonFindExtraConfig {
  limit?: number
  page?: number
}

export interface ReadOneExtraConfig extends CommonFindExtraConfig {
  throwErrorIf?: ActionToTakeIfType
}

interface CommonCreateUpdateAnDeleteExtraConfig {
  includeDeleted?: boolean
  transaction?: Transaction
}

interface CommonCreateAndUpdateExtraConfig
  extends CommonCreateUpdateAnDeleteExtraConfig {
  throwErrorIf?: ActionToTakeIfType
}

export type CreateExtraConfig = CommonCreateAndUpdateExtraConfig
export type UpdateExtraConfig = CommonCreateAndUpdateExtraConfig
export type DeleteExtraConfig = CommonCreateUpdateAnDeleteExtraConfig
