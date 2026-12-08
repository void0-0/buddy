import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createBudgetMonthPaychecks: Migration = {
    down: async ({ context }) => {
        await context.dropTable("budget_month_paychecks");
    },
    name: "202612081012-create-budget-month-paychecks",
    up: async ({ context }) => {
        // A denormalized snapshot: names and amounts are copied, so later changes never rewrite history.
        await context.createTable(
            "budget_month_paychecks",
            {
                ...commonColumns(),
                amount_cents: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED },
                budget_month_id: { allowNull: false, type: DataTypes.UUID },
                date: { allowNull: false, type: DataTypes.DATEONLY },
                household_id: { allowNull: false, type: DataTypes.UUID },
                income_name: { allowNull: false, type: DataTypes.STRING(120) },
                is_surplus: { allowNull: false, type: DataTypes.BOOLEAN },
                participant_name: { allowNull: false, type: DataTypes.STRING(120) },
                sort_order: { allowNull: false, type: DataTypes.INTEGER.UNSIGNED }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "budget_month_paychecks", "household_id", "households");
        await addIndexedForeignKey(context, "budget_month_paychecks", "budget_month_id", "budget_months");
    }
};
