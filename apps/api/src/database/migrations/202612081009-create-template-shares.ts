import { DataTypes } from "sequelize";

import { addActiveUniqueIndex } from "./active-unique-index";
import { commonColumns } from "./common-columns";
import { addIndexedForeignKey } from "./indexed-foreign-key";
import type { Migration } from "./migration";
import { TABLE_OPTIONS } from "./table-options";

export const createTemplateShares: Migration = {
    down: async ({ context }) => {
        await context.dropTable("template_shares");
    },
    name: "202612081009-create-template-shares",
    up: async ({ context }) => {
        await context.createTable(
            "template_shares",
            {
                ...commonColumns(),
                amount_cents: { allowNull: false, type: DataTypes.BIGINT.UNSIGNED },
                household_id: { allowNull: false, type: DataTypes.UUID },
                line_id: { allowNull: false, type: DataTypes.UUID },
                participant_id: { allowNull: false, type: DataTypes.UUID }
            },
            TABLE_OPTIONS
        );
        await addIndexedForeignKey(context, "template_shares", "household_id", "households");
        await addIndexedForeignKey(context, "template_shares", "line_id", "template_lines");
        await addIndexedForeignKey(context, "template_shares", "participant_id", "participants");
        // One live share per participant in a line.
        await addActiveUniqueIndex(
            context,
            "template_shares",
            "line_id",
            ["participant_id"],
            "template_shares_active_line_id_participant_id"
        );
    }
};
