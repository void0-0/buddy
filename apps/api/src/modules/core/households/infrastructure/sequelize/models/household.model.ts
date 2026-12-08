import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `households` table. `archived_at` (a common column) marks an archived household. */
@CommonTable({ tableName: "households" })
export class SequelizeHousehold extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;
}
