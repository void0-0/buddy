import { DataTypes } from "sequelize";

import { addActiveUniqueIndex } from "./active-unique-index";
import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createBudgetMonths: Migration = {
    down: async ({ context }) => {
        await context.dropTable("budget_months");
    },
    name: "202612081011-create-budget-months",
    up: async ({ context }) => {
        await context.createTable(
            "budget_months",
            {
                ...commonColumns(),
                generated_at: { allowNull: false, type: DataTypes.DATE(3) },
                household_id: { allowNull: false, type: DataTypes.UUID },
                // `YYYY-MM`.
                month: { allowNull: false, type: DataTypes.CHAR(7) }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "budget_months", "household_id", "households");
        // The locking read of one month (`household_id` + `month`) locks that row only, not every month of the household.
        await context.addIndex("budget_months", ["household_id", "month"], {
            name: "budget_months_household_id_month"
        });
        // One live budget month per household and month.
        await addActiveUniqueIndex(context, "budget_months", "household_id", ["month"], "budget_months_active_month");
    }
};
