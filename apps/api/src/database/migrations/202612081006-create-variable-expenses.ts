import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createVariableExpenses: Migration = {
    down: async ({ context }) => {
        await context.dropTable("variable_expenses");
    },
    name: "202612081006-create-variable-expenses",
    up: async ({ context }) => {
        await context.createTable(
            "variable_expenses",
            {
                ...commonColumns(),
                account_id: { allowNull: false, type: DataTypes.UUID },
                amount_cents: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED },
                // The optional `DayOfMonthRule` value object (NULL without a due day), validated when read.
                due_day: { allowNull: true, type: DataTypes.JSON },
                household_id: { allowNull: false, type: DataTypes.UUID },
                name: { allowNull: false, type: DataTypes.STRING(120) }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "variable_expenses", "household_id", "households");
        await addIndexedForeignKey(context, "variable_expenses", "account_id", "accounts");
    }
};
