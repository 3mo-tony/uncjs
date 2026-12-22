import { getDatabaseConnection } from '@loaders'
import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model
} from 'sequelize'

/** Logins, email verifications and password resets. */
export interface AuthTokenInstance extends Model<
  InferAttributes<AuthTokenInstance>,
  InferCreationAttributes<AuthTokenInstance>
> {
  id: CreationOptional<number>
  type: string
  tokenHash: string
  userId: number
  expiresAt: Date
}

export const AuthTokenModel = getDatabaseConnection().define<AuthTokenInstance>(
  'AuthToken',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    type: { type: DataTypes.TEXT, allowNull: false },
    tokenHash: { type: DataTypes.TEXT, allowNull: false, unique: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false }
  },
  { tableName: 'auth_tokens' }
)
