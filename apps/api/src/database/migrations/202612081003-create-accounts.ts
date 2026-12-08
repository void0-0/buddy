import { DataTypes } from "sequelize";

import type { Migration } from "./migration";
import { addNameKeyColumn } from "./name-key-column";
import { TABLE_OPTIONS } from "./table-options";

export const createAccounts: Migration = {
    down: async ({ context }) => {
        await context.dropTable("accounts");
    },
    name: "202612081003-create-accounts",
    up: async ({ context }) => {
        await context.createTable(
            "accounts",
            {
                created_at: { allowNull: false, type: DataTypes.DATE(3) },
                deleted_at: { allowNull: true, type: DataTypes.DATE(3) },
                household_id: {
                    allowNull: false,
                    references: { key: "id", model: "households" },
                    type: DataTypes.UUID
                },
                id: { allowNull: false, primaryKey: true, type: DataTypes.UUID },
                name: { allowNull: false, type: DataTypes.STRING(120) },
                note: { allowNull: true, type: DataTypes.STRING(500) },
                updated_at: { allowNull: false, type: DataTypes.DATE(3) }
            },
            TABLE_OPTIONS
        );
        await addNameKeyColumn(context, "accounts");
    }
};
