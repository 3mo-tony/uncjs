import { FieldsPop } from '@types'
import { MESSAGES } from '@constants'
import { PopulateOptions } from 'mongoose'

import { AppError } from './app-error.class'

function buildPopulate(
  fieldSplit: string[],
  basePopulate: PopulateOptions[],
  fieldsPop: Record<string, unknown> | undefined
) {
  const [current, ...rest] = fieldSplit
  let baseObject = basePopulate.find((p) => p.path === current)
  if (!baseObject) {
    baseObject = { path: current!, populate: [] }
    basePopulate.push(baseObject)
  }

  if (rest.length > 0) {
    buildPopulate(
      rest,
      (baseObject.populate as PopulateOptions[]) || [],
      fieldsPop?.[rest[0]!] as Record<string, unknown> | undefined
    )
  } else if (typeof fieldsPop?.[current!] === 'object') {
    for (const key in fieldsPop?.[current!] as object) {
      buildPopulate(
        [key],
        (baseObject.populate as PopulateOptions[]) || [],
        (fieldsPop[current!] as Record<string, unknown>)[key] as Record<
          string,
          unknown
        >
      )
    }
  } else if (fieldsPop?.[current!] === 'true' || fieldsPop?.[current!] === true) {
    baseObject.populate = undefined
  }
}

export function populationBuilder<T>(
  fieldsPop?: FieldsPop<T>
): PopulateOptions[] {
  const populate: PopulateOptions[] = []
  if (!fieldsPop) return populate

  function processFieldsPop(
    fields: Record<string, unknown>,
    basePath: string[] = [],
    depth = 0
  ) {
    if (depth > 3) {
      throw new AppError(MESSAGES.SECURITY.TOO_MANY_NESTED_FIELDS, 400)
    }
    for (const key in fields) {
      if (typeof fields[key] === 'object' && fields[key] !== null) {
        processFieldsPop(
          fields[key] as Record<string, unknown>,
          [...basePath, key],
          depth + 1
        )
      } else {
        buildPopulate([...basePath, key], populate, fieldsPop as Record<string, unknown>)
      }
    }
  }

  processFieldsPop(fieldsPop as Record<string, unknown>)
  return populate
}
