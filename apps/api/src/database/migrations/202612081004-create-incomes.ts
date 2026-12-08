import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createIncomes: Migration = {
    down: async ({ context }) => {
        await context.dropTable("incomes");
    },
    name: "202612081004-create-incomes",
    up: async ({ context }) => {
        await context.createTable(
            "incomes",
            {
                ...commonColumns(),
                amount_cents: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED },
                household_id: { allowNull: false, type: DataTypes.UUID },
                name: { allowNull: false, type: DataTypes.STRING(120) },
                participant_id: { allowNull: false, type: DataTypes.UUID },
                // The `IncomeSchedule` value object, validated with its contracts schema when read.
                schedule: { allowNull: false, type: DataTypes.JSON }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "incomes", "household_id", "households");
        await addIndexedForeignKey(context, "incomes", "participant_id", "participants");
    }
};
