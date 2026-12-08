import { DataTypes } from "sequelize";
import { Column } from "sequelize-typescript";

import { CommonColumnsModel, CommonTable } from "../../../../../../common/persistence/sequelize/common-columns.model";

/** `template_lines` table: the line of one expense (`expense_kind` + `expense_id`) in a template. */
@CommonTable({ tableName: "template_lines" })
export class SequelizeTemplateLine extends CommonColumnsModel {
    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public expenseId: string;

    /** `fixed` or `variable`, validated with its contracts schema when read. */
    @Column({ allowNull: false, type: DataTypes.STRING(16) })
    declare public expenseKind: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public householdId: string;

    @Column({ allowNull: false, type: DataTypes.UUID })
    declare public templateId: string;
}
