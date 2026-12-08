import { DataTypes } from "sequelize";

import type { Migration } from "./migration";
import { addNameKeyColumn } from "./name-key-column";
import { TABLE_OPTIONS } from "./table-options";

export const createParticipants: Migration = {
    down: async ({ context }) => {
        await context.dropTable("participants");
    },
    name: "202612081002-create-participants",
    up: async ({ context }) => {
        await context.createTable(
            "participants",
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
                sort_order: { allowNull: false, type: DataTypes.INTEGER.UNSIGNED },
                updated_at: { allowNull: false, type: DataTypes.DATE(3) }
            },
            TABLE_OPTIONS
        );
        await context.addIndex("participants", ["household_id", "sort_order"], {
            name: "participants_household_id_sort_order"
        });
        await addNameKeyColumn(context, "participants");
    }
};
