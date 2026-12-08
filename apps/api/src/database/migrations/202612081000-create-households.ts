import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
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
                ...commonColumns(),
                name: { allowNull: false, type: DataTypes.STRING(120) }
            },
            TABLE_OPTIONS
        );
        await context.addIndex("households", ["deleted_at", "archived_at"], {
            name: "households_deleted_at_archived_at"
        });
    }
};
