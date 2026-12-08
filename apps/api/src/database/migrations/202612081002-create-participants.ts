import { DataTypes } from "sequelize";

import { commonColumns } from "./common-columns";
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
                ...commonColumns(),
                household_id: {
                    allowNull: false,
                    references: { key: "id", model: "households" },
                    type: DataTypes.UUID
                },
                name: { allowNull: false, type: DataTypes.STRING(120) },
                sort_order: { allowNull: false, type: DataTypes.INTEGER.UNSIGNED }
            },
            TABLE_OPTIONS
        );
        await context.addIndex("participants", ["household_id", "sort_order"], {
            name: "participants_household_id_sort_order"
        });
        await addNameKeyColumn(context, "participants");
    }
};
