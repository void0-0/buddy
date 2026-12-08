import { DataTypes } from "sequelize";

import { addActiveUniqueIndex } from "./active-unique-index";
import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createTemplates: Migration = {
    down: async ({ context }) => {
        await context.dropTable("templates");
    },
    name: "202612081007-create-templates",
    up: async ({ context }) => {
        await context.createTable(
            "templates",
            {
                ...commonColumns(),
                household_id: { allowNull: false, type: DataTypes.UUID },
                // Optimistic-lock version, incremented by every change of the template.
                version: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "templates", "household_id", "households");
        // One live template per household.
        await addActiveUniqueIndex(context, "templates", "household_id", [], "templates_active_household_id");
    }
};
