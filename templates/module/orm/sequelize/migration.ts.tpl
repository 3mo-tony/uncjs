import { DataTypes, QueryInterface } from 'sequelize'

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.createTable('{{moduleTableKey}}', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
{{migrationFields}},
    createdAt: { type: DataTypes.DATE, allowNull: false },
    updatedAt: { type: DataTypes.DATE, allowNull: false }
  })
{{migrationIndexes}}}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.dropTable('{{moduleTableKey}}')
}
