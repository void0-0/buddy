import { DataTypes } from "sequelize";
import { Column, CreatedAt, DeletedAt, Model, PrimaryKey, Table, UpdatedAt } from "sequelize-typescript";
import type { TableOptions } from "sequelize-typescript";

/**
 * Base of every Sequelize model: the five common columns every table has (`id` UUID v7, `archived_at`, `created_at`,
 * `updated_at`, `deleted_at`, all timestamps `DATETIME(3)`). `archived_at` only has a behaviour where the domain
 * defines one (households); elsewhere it stays null. Declare a model with {@link CommonTable}.
 */
export abstract class CommonColumnsModel extends Model {
    @Column({ allowNull: true, type: DataTypes.DATE(3) })
    declare public archivedAt: Date | null;

    @CreatedAt
    @Column({ allowNull: false, type: DataTypes.DATE(3) })
    declare public createdAt: Date;

    @DeletedAt
    @Column({ allowNull: true, type: DataTypes.DATE(3) })
    declare public deletedAt: Date | null;

    @PrimaryKey
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public id: string;

    @UpdatedAt
    @Column({ allowNull: false, type: DataTypes.DATE(3) })
    declare public updatedAt: Date;
}

/**
 * `@Table` of a {@link CommonColumnsModel}: snake_case columns (`underscored`) and soft delete (`paranoid`: a deleted
 * row keeps its `deleted_at` and disappears from every read).
 */
export function CommonTable(options: Pick<TableOptions, "tableName">): ClassDecorator {
    // sequelize-typescript types the decorator it returns as `Function`.
    return Table({ ...options, paranoid: true, timestamps: true, underscored: true }) as ClassDecorator;
}
