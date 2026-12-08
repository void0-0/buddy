import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `variable_expenses` table. `due_day` is the optional `DayOfMonthRule` value object, as JSON (`NULL` without a due day). */
@CommonTable({ tableName: "variable_expenses" })
export class SequelizeVariableExpense extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public accountId: string;

    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public amountCents: number;

    /** The due day, validated with its contracts schema when read. */
    @Column({ allowNull: true, type: DataTypes.JSON })
    declare public dueDay: unknown;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;
}
