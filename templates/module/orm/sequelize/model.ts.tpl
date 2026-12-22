import { Tables } from '@constants'
import { {{moduleModelInterface}} } from '@contracts'
import { getDatabaseConnection } from '@loaders'
import { {{sequelizeImports}} } from 'sequelize'

const {{moduleSingularPascal}} = getDatabaseConnection().define<{{moduleModelInterface}}>(
  Tables.{{moduleTableKey}},
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
{{sequelizeFields}}
  },
  {
    timestamps: true
  }
)

export const {{moduleModelName}} = {{moduleSingularPascal}}
