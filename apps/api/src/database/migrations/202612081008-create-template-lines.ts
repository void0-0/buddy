import { DataTypes } from "sequelize";

import { addActiveUniqueIndex } from "./active-unique-index";
import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createTemplateLines: Migration = {
    down: async ({ context }) => {
        await context.dropTable("template_lines");
    },
    name: "202612081008-create-template-lines",
    up: async ({ context }) => {
        await context.createTable(
            "template_lines",
            {
                ...commonColumns(),
                // A fixed or a variable expense (`expense_kind`): no foreign key, the id refers to one of two tables.
                expense_id: { allowNull: false, type: DataTypes.UUID },
                expense_kind: { allowNull: false, type: DataTypes.STRING(16) },
                household_id: { allowNull: false, type: DataTypes.UUID },
                template_id: { allowNull: false, type: DataTypes.UUID }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "template_lines", "household_id", "households");
        await addIndexedForeignKey(context, "template_lines", "template_id", "templates");
        await context.addIndex("template_lines", ["household_id", "expense_kind", "expense_id"], {
            name: "template_lines_household_id_expense"
        });
        // One live line per expense in a template.
        await addActiveUniqueIndex(
            context,
            "template_lines",
            "template_id",
            ["expense_kind", "expense_id"],
            "template_lines_active_template_id_expense"
        );
    }
};
