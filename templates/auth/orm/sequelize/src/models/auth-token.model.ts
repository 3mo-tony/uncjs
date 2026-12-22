import { getDatabaseConnection } from '@loaders'
import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model
} from 'sequelize'

/** Logins, codes and everything else that works for a limited time. */
export interface AuthTokenInstance extends Model<
  InferAttributes<AuthTokenInstance>,
  InferCreationAttributes<AuthTokenInstance>
> {
  id: CreationOptional<number>
  type: string
  tokenHash: string
  attempts: CreationOptional<number>
  userId: number
  expiresAt: Date
}

export const AuthTokenModel = getDatabaseConnection().define<AuthTokenInstance>(
  'AuthToken',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    type: { type: DataTypes.STRING, allowNull: false },
    tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    /** How often a code was guessed */
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false }
  },
  { tableName: 'auth_tokens' }
)
