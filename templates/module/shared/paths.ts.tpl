import {
  create{{moduleSingularPascal}}Schema,
  get{{moduleSingularPascal}}Schema,
  list{{modulePascal}}Schema,
  update{{moduleSingularPascal}}Schema
} from '@schema'

import { crudPaths } from '../crud'

export const {{moduleCamel}}Paths = crudPaths({
  path: '{{moduleRoutePath}}',
  tag: '{{modulePascal}}',
  create: create{{moduleSingularPascal}}Schema,
  update: update{{moduleSingularPascal}}Schema,
  get: get{{moduleSingularPascal}}Schema,
  list: list{{modulePascal}}Schema,
  isProtected: {{isProtected}}
})
