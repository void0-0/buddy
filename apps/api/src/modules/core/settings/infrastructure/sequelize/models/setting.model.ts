import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/**
 * `settings` table: one live JSON value per scope and key. Removing a key soft-deletes its row; the generated
 * `active_scope` column (not mapped) keeps (scope, key) unique among the rows that are not deleted.
 */
@CommonTable({ tableName: "settings" })
export class SequelizeSetting extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.STRING(64) })
    declare public key: string;

    @Column({ allowNull: false, type: DataTypes.STRING(100) })
    declare public scope: string;

    /** The JSON value, validated with the schema of its key when read. */
    @Column({ allowNull: false, type: DataTypes.JSON })
    declare public value: unknown;
}
