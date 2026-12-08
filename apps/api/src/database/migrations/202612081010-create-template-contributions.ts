import { DataTypes } from "sequelize";

import { addActiveUniqueIndex } from "./active-unique-index";
import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createTemplateContributions: Migration = {
    down: async ({ context }) => {
        await context.dropTable("template_contributions");
    },
    name: "202612081010-create-template-contributions",
    up: async ({ context }) => {
        await context.createTable(
            "template_contributions",
            {
                ...commonColumns(),
                amount_cents: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED },
                household_id: { allowNull: false, type: DataTypes.UUID },
                income_id: { allowNull: false, type: DataTypes.UUID },
                line_id: { allowNull: false, type: DataTypes.UUID },
                // 0 for a monthly income; 0 or 1 for a biweekly income (the planned paychecks of a normal month).
                occurrence_index: { allowNull: false, type: DataTypes.TINYINT.UNSIGNED }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "template_contributions", "household_id", "households");
        await addIndexedForeignKey(context, "template_contributions", "line_id", "template_lines");
        await addIndexedForeignKey(context, "template_contributions", "income_id", "incomes");
        // The contributions an income no longer funds (`income_id`, from an `occurrence_index` on).
        await context.addIndex("template_contributions", ["income_id", "occurrence_index"], {
            name: "template_contributions_income_id_occurrence_index"
        });
        // One live contribution per paycheck occurrence in a line.
        await addActiveUniqueIndex(
            context,
            "template_contributions",
            "line_id",
            ["income_id", "occurrence_index"],
            "template_contributions_active_line_id_occurrence"
        );
    }
};
