import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `budget_months` table: one live budget month per household and month; `archived_at` freezes it. */
@CommonTable({ tableName: "budget_months" })
export class SequelizeBudgetMonth extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.DATE(3) })
    declare public generatedAt: Date;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    /** `YYYY-MM`, validated with its contracts schema when read. */
    @Column({ allowNull: false, type: DataTypes.CHAR(7) })
    declare public month: string;
}
