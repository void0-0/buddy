import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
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
                ...commonColumns(),
                key: { allowNull: false, type: DataTypes.STRING(64) },
                scope: { allowNull: false, type: DataTypes.STRING(100) },
                value: { allowNull: false, type: DataTypes.JSON }
            },
            TABLE_OPTIONS
        );
        // One live value per layer (`app`, `module:<id>`) and key: `active_scope` is the scope, or NULL once the row is
        // soft-deleted (NULLs never collide in a unique index), so setting a removed key again inserts a new row.
        await context.sequelize.query(
            "ALTER TABLE `settings` " +
                "ADD COLUMN `active_scope` VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin " +
                "GENERATED ALWAYS AS (IF(`deleted_at` IS NULL, `scope`, NULL)) VIRTUAL AFTER `scope`, " +
                "ADD UNIQUE INDEX `settings_active_scope_key` (`active_scope`, `key`), " +
                "ADD INDEX `settings_scope` (`scope`)"
        );
    }
};
