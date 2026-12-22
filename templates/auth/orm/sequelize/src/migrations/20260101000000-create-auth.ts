import { DataTypes, QueryInterface } from 'sequelize'

const id = { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true }
const userId = {
  type: DataTypes.INTEGER,
  allowNull: false,
  references: { model: 'auth_users', key: 'id' },
  onDelete: 'CASCADE'
}
const timestamps = {
  createdAt: { type: DataTypes.DATE, allowNull: false },
  updatedAt: { type: DataTypes.DATE, allowNull: false }
}

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.createTable('auth_users', {
    id,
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
    ...timestamps
  })
  await queryInterface.createTable('auth_tokens', {
    id,
    type: { type: DataTypes.STRING, allowNull: false },
    tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    userId,
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    ...timestamps
  })
  await queryInterface.addIndex('auth_tokens', ['userId'])
  // @if passkey
  await queryInterface.createTable('auth_passkeys', {
    id,
    credentialId: {
      type: DataTypes.STRING(500),
      allowNull: false,
      unique: true
    },
    publicKey: { type: DataTypes.TEXT, allowNull: false },
    counter: { type: DataTypes.INTEGER, allowNull: false },
    userId,
    ...timestamps
  })
  await queryInterface.addIndex('auth_passkeys', ['userId'])
  // @end
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  // @if passkey
  await queryInterface.dropTable('auth_passkeys')
  // @end
  await queryInterface.dropTable('auth_tokens')
  await queryInterface.dropTable('auth_users')
}
