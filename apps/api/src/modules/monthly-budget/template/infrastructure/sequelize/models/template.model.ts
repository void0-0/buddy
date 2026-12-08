import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `templates` table: one live template per household, with its optimistic-lock `version`. */
@CommonTable({ tableName: "templates" })
export class SequelizeTemplate extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public version: number;
}
