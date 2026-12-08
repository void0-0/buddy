import { DataTypes } from "sequelize";
import { Column, Model, PrimaryKey, Table } from "sequelize-typescript";

/** `settings` table: one JSON value per scope and key (removing a key deletes its row: it is not a resource). */
@Table({ tableName: "settings", underscored: true })
export class SequelizeSetting extends Model {
    @PrimaryKey
    @Column({ type: DataTypes.STRING(64) })
    declare public key: string;

    @PrimaryKey
    @Column({ type: DataTypes.STRING(100) })
    declare public scope: string;

    /** The JSON value, validated with the schema of its key when read. */
    @Column({ allowNull: false, type: DataTypes.JSON })
    declare public value: unknown;
}
