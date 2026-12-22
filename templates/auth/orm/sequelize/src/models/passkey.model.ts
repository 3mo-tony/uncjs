// @file passkey
import { getDatabaseConnection } from '@loaders'
import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model
} from 'sequelize'

export interface PasskeyInstance extends Model<
  InferAttributes<PasskeyInstance>,
  InferCreationAttributes<PasskeyInstance>
> {
  id: CreationOptional<number>
  credentialId: string
  publicKey: string
  counter: number
  userId: number
}

export const PasskeyModel = getDatabaseConnection().define<PasskeyInstance>(
  'Passkey',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    credentialId: {
      type: DataTypes.STRING(500),
      allowNull: false,
      unique: true
    },
    publicKey: { type: DataTypes.TEXT, allowNull: false },
    counter: { type: DataTypes.INTEGER, allowNull: false },
    userId: { type: DataTypes.INTEGER, allowNull: false }
  },
  { tableName: 'auth_passkeys' }
)
