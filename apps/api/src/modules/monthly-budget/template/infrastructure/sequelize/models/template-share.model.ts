import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `template_shares` table: the part of a line's expense a participant pays. */
@CommonTable({ tableName: "template_shares" })
export class SequelizeTemplateShare extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.BIGINT.UNSIGNED })
    declare public amountCents: number;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public lineId: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public participantId: string;
}
