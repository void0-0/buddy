import { DataTypes } from "sequelize";
import { Column, Model, PrimaryKey, Table } from "sequelize-typescript";

/**
 * `participants` table: snake_case columns, soft-deleted (`deleted_at`). The generated `name_key` column (not mapped)
 * makes names unique within a household, case-insensitively, among the rows that are not deleted.
 */
@Table({ paranoid: true, tableName: "participants", underscored: true })
export class SequelizeParticipant extends Model {
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @PrimaryKey
    @Column({ type: DataTypes.UUID })
    declare public id: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;

    @Column({ allowNull: false, type: DataTypes.INTEGER.UNSIGNED })
    declare public sortOrder: number;
}
