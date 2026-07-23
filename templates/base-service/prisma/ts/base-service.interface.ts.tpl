import { ActionToTakeIfType } from '@types'

interface CommonFindExtraConfig {
  include?: Record<string, unknown> | unknown
  select?: Record<string, boolean>
  orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[]
  includeDeleted?: boolean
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
  throwErrorIf?: ActionToTakeIfType
}

export type CreateExtraConfig = CommonMutationExtraConfig & {
  include?: Record<string, unknown> | unknown
}
export type UpdateExtraConfig = CommonMutationExtraConfig & {
  include?: Record<string, unknown> | unknown
}
export type DeleteExtraConfig = CommonMutationExtraConfig
