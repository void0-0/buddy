import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `template_contributions` table: the amount taken from one planned paycheck occurrence of an income for a line. */
@CommonTable({ tableName: "template_contributions" })
export class SequelizeTemplateContribution extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public amountCents: number;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public incomeId: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public lineId: string;

    /** 0 or 1, validated with its contracts schema when read. */
    @Column({ allowNull: false, type: DataTypes.TINYINT.UNSIGNED })
    declare public occurrenceIndex: number;
}
