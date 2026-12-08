import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createFixedExpenses: Migration = {
    down: async ({ context }) => {
        await context.dropTable("fixed_expenses");
    },
    name: "202612081005-create-fixed-expenses",
    up: async ({ context }) => {
        await context.createTable(
            "fixed_expenses",
            {
                ...commonColumns(),
                account_id: { allowNull: false, type: DataTypes.UUID },
                amount_cents: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED },
                // The `DayOfMonthRule` value object, validated with its contracts schema when read.
                due_day: { allowNull: false, type: DataTypes.JSON },
                household_id: { allowNull: false, type: DataTypes.UUID },
                name: { allowNull: false, type: DataTypes.STRING(120) }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "fixed_expenses", "household_id", "households");
        await addIndexedForeignKey(context, "fixed_expenses", "account_id", "accounts");
    }
};
