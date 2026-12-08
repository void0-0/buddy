import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `incomes` table. `schedule` is the `IncomeSchedule` value object, as JSON. */
@CommonTable({ tableName: "incomes" })
export class SequelizeIncome extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public amountCents: number;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.STRING(120) })
    declare public name: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public participantId: string;

    /** The schedule, validated with its contracts schema when read. */
    @Column({ allowNull: false, type: DataTypes.JSON })
    declare public schedule: unknown;
}
