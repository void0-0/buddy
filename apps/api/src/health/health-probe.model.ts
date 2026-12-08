import { Column, DataType, Model, Table } from "sequelize-typescript";

/**
 * Minimal model proving that sequelize-typescript decorators and their metadata work on the Bun runtime.
 * It has no table in production: it is replaced by the real domain models.
 */
@Table({ tableName: "health_probes", timestamps: false })
export class HealthProbe extends Model {
    @Column({ allowNull: false, type: DataType.STRING(32) })
    declare public label: string;
}
