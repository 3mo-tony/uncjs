export const ActionToTakeIf = {
  NothingToDo: 'NothingToDo',
  NotFound: 'NotFound',
  Found: 'Found'
} as const

export type ActionToTakeIfType =
  (typeof ActionToTakeIf)[keyof typeof ActionToTakeIf]

export type SortOrder = 'ASC' | 'DESC'
