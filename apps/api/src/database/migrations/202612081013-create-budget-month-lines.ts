import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createBudgetMonthLines: Migration = {
    down: async ({ context }) => {
        await context.dropTable("budget_month_lines");
    },
    name: "202612081013-create-budget-month-lines",
    up: async ({ context }) => {
        // A denormalized snapshot of a template contribution: only `paid` and `paid_at` change afterwards.
        await context.createTable(
            "budget_month_lines",
            {
                ...commonColumns(),
                account_name: { allowNull: false, type: DataTypes.STRING(120) },
                amount_cents: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED },
                budget_month_id: { allowNull: false, type: DataTypes.UUID },
                due_date: { allowNull: true, type: DataTypes.DATEONLY },
                expense_name: { allowNull: false, type: DataTypes.STRING(120) },
                household_id: { allowNull: false, type: DataTypes.UUID },
                paid: { allowNull: false, type: DataTypes.BOOLEAN },
                paid_at: { allowNull: true, type: DataTypes.DATE(3) },
                paycheck_id: { allowNull: false, type: DataTypes.UUID },
                sort_order: { allowNull: false, type: DataTypes.INTEGER.UNSIGNED }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "budget_month_lines", "household_id", "households");
        await addIndexedForeignKey(context, "budget_month_lines", "budget_month_id", "budget_months");
        await addIndexedForeignKey(context, "budget_month_lines", "paycheck_id", "budget_month_paychecks");
    }
};
