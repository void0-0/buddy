import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `budget_month_lines` table: a transfer of a budget month paycheck (denormalized snapshot), to tick. */
@CommonTable({ tableName: "budget_month_lines" })
export class SequelizeBudgetMonthLine extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public accountName: string;

    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public amountCents: number;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public budgetMonthId: string;

    /** `YYYY-MM-DD`, or NULL for an expense without a due day. */
    @Column({ allowNull: true, type: DataTypes.DATEONLY })
    declare public dueDate: string | null;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public expenseName: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.BOOLEAN })
    declare public paid: boolean;

    @Column({ allowNull: true, type: DataTypes.DATE(3) })
    declare public paidAt: Date | null;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public paycheckId: string;

    @Column({ allowNull: false, type: DataTypes.INTEGER.UNSIGNED })
    declare public sortOrder: number;
}
