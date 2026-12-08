import { DataTypes } from "sequelize";

import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createHouseholds: Migration = {
    down: async ({ context }) => {
        await context.dropTable("households");
    },
    name: "202612081000-create-households",
    up: async ({ context }) => {
        await context.createTable(
            "households",
            {
                archived_at: { allowNull: true, type: DataTypes.DATE(3) },
                created_at: { allowNull: false, type: DataTypes.DATE(3) },
                deleted_at: { allowNull: true, type: DataTypes.DATE(3) },
                id: { allowNull: false, primaryKey: true, type: DataTypes.UUID },
                name: { allowNull: false, type: DataTypes.STRING(120) },
                updated_at: { allowNull: false, type: DataTypes.DATE(3) }
            },
            TABLE_OPTIONS
        );
        await context.addIndex("households", ["deleted_at", "archived_at"], {
            name: "households_deleted_at_archived_at"
        });
    }
};
