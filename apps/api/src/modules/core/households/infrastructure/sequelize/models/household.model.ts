import { DataTypes } from "sequelize";
import { Column, Model, PrimaryKey, Table } from "sequelize-typescript";

/** `households` table: snake_case columns, soft-deleted (`deleted_at`). */
@Table({ paranoid: true, tableName: "households", underscored: true })
export class SequelizeHousehold extends Model {
    @Column({ allowNull: true, type: DataTypes.DATE(3) })
    declare public archivedAt: Date | null;

    @PrimaryKey
    @Column({ type: DataTypes.UUID })
    declare public id: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;
}
