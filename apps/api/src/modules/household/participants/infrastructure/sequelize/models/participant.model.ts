import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/**
 * `participants` table. The generated `name_key` column (not mapped) makes names unique within a household,
 * case-insensitively, among the rows that are not deleted.
 */
@CommonTable({ tableName: "participants" })
export class SequelizeParticipant extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;

    @Column({ allowNull: false, type: DataTypes.INTEGER.UNSIGNED })
    declare public sortOrder: number;
}
