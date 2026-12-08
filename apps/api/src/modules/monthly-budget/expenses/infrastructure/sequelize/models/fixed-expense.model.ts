import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `fixed_expenses` table. `due_day` is the `DayOfMonthRule` value object, as JSON. */
@CommonTable({ tableName: "fixed_expenses" })
export class SequelizeFixedExpense extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public accountId: string;

    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public amountCents: number;

    /** The due day, validated with its contracts schema when read. */
    @Column({ allowNull: false, type: DataTypes.JSON })
    declare public dueDay: unknown;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;
}
