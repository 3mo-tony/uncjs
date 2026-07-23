import { ActionToTakeIfType } from '@types'
import { PopulateOptions } from 'mongoose'

interface CommonFindExtraConfig {
  populateFields?: (PopulateOptions | string)[]
  sort?: Record<string, 1 | -1>
  select?: string
  includeDeleted?: boolean
  session?: unknown
}

export interface FindAllExtraConfig extends CommonFindExtraConfig {
  limit?: number
  page?: number
}

export interface ReadOneExtraConfig extends CommonFindExtraConfig {
  throwErrorIf?: ActionToTakeIfType
}

interface CommonMutationExtraConfig {
  includeDeleted?: boolean
  session?: unknown
  throwErrorIf?: ActionToTakeIfType
}

export type CreateExtraConfig = CommonMutationExtraConfig
export type UpdateExtraConfig = CommonMutationExtraConfig
export type DeleteExtraConfig = CommonMutationExtraConfig
