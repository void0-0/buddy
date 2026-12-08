import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/**
 * `accounts` table. The generated `name_key` column (not mapped) makes names unique within a household,
 * case-insensitively, among the rows that are not deleted.
 */
@CommonTable({ tableName: "accounts" })
export class SequelizeAccount extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;

    @Column({ allowNull: true, type: DataTypes.STRING(500) })
    declare public note: string | null;
}
