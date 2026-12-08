import { DataTypes } from "sequelize";

import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createSettings: Migration = {
    down: async ({ context }) => {
        await context.dropTable("settings");
    },
    name: "202612081001-create-settings",
    up: async ({ context }) => {
        await context.createTable(
            "settings",
            {
                created_at: { allowNull: false, type: DataTypes.DATE(3) },
                key: { allowNull: false, type: DataTypes.STRING(64) },
                scope: { allowNull: false, type: DataTypes.STRING(100) },
                updated_at: { allowNull: false, type: DataTypes.DATE(3) },
                value: { allowNull: false, type: DataTypes.JSON }
            },
            TABLE_OPTIONS
        );
        // One JSON value per layer (`app`, `module:<id>`) and key, the layer first.
        await context.addConstraint("settings", { fields: ["scope", "key"], name: "PRIMARY", type: "primary key" });
    }
};
