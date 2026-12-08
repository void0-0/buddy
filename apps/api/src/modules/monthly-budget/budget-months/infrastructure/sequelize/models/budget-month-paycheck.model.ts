import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `budget_month_paychecks` table: a real paycheck of a budget month (denormalized snapshot). */
@CommonTable({ tableName: "budget_month_paychecks" })
export class SequelizeBudgetMonthPaycheck extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public amountCents: number;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public budgetMonthId: string;

    /** `YYYY-MM-DD`. */
    @Column({ allowNull: false, type: DataTypes.DATEONLY })
    declare public date: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public incomeName: string;

    @Column({ allowNull: false, type: DataTypes.BOOLEAN })
    declare public isSurplus: boolean;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public participantName: string;

    @Column({ allowNull: false, type: DataTypes.INTEGER.UNSIGNED })
    declare public sortOrder: number;
}
