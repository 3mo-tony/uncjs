import { getDatabaseConnection } from '@loaders'
import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model
} from 'sequelize'

export interface UserInstance extends Model<
  InferAttributes<UserInstance>,
  InferCreationAttributes<UserInstance>
> {
  id: CreationOptional<number>
  name: string
  // @if email
  // @if both
  email: CreationOptional<string | null>
  // @else
  email: string
  // @end
  emailVerifiedAt: CreationOptional<Date | null>
  // @end
  // @if phone
  // @if both
  phone: CreationOptional<string | null>
  // @else
  phone: string
  // @end
  phoneVerifiedAt: CreationOptional<Date | null>
  // @end
  // @if username
  username: CreationOptional<string | null>
  // @end
  // @if password
  passwordHash: CreationOptional<string | null>
  // @end
  // @if google
  googleId: CreationOptional<string | null>
  // @end
  // @if apple
  appleId: CreationOptional<string | null>
  // @end
  // @if otp2
  otpEnabled: CreationOptional<boolean>
  // @end
  // @if totp
  totpSecret: CreationOptional<string | null>
  totpStep: CreationOptional<number | null>
  // @end
  role: CreationOptional<string>
  createdAt: CreationOptional<Date>
  updatedAt: CreationOptional<Date>
}

export const UserModel = getDatabaseConnection().define<UserInstance>(
  'User',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false },
    // @if email
    // @if both
    email: { type: DataTypes.STRING(254), unique: true },
    // @else
    email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
    // @end
    emailVerifiedAt: { type: DataTypes.DATE },
    // @end
    // @if phone
    // @if both
    phone: { type: DataTypes.STRING(20), unique: true },
    // @else
    phone: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    // @end
    phoneVerifiedAt: { type: DataTypes.DATE },
    // @end
    // @if username
    username: { type: DataTypes.STRING(30), unique: true },
    // @end
    // @if password
    passwordHash: { type: DataTypes.STRING },
    // @end
    // @if google
    googleId: { type: DataTypes.STRING, unique: true },
    // @end
    // @if apple
    appleId: { type: DataTypes.STRING, unique: true },
    // @end
    // @if otp2
    otpEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // @end
    // @if totp
    totpSecret: { type: DataTypes.STRING },
    totpStep: { type: DataTypes.INTEGER },
    // @end
    role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'user' },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE
  },
  { tableName: 'auth_users' }
)
