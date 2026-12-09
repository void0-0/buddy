import { QueryTypes } from "sequelize";
import type { QueryInterface, Transaction } from "sequelize";
import { v7 } from "uuid";

import type { Migration } from "./migration";

interface IdRow {
    readonly id: string;
}

interface SettingRow {
    readonly id: string;
    readonly key: string;
    readonly scope: string;
}

/** Prefix of the module layers shared by the whole instance, replaced by a module layer per household. */
const MODULE_SCOPE_PREFIX = "module:";

/**
 * The first data migration (allowed because no database is deployed yet). Settings gain a household layer, and the
 * module layers move from the instance (`module:<id>`) to each household (`household:<id>:module:<id>`):
 * - `up` copies each live `module:<id>` value into the module layer of every household that is not deleted (archived
 *   ones included), with a new UUID v7 id, then soft-deletes the instance row; the effective rounding of every
 *   household is unchanged;
 * - `down` soft-deletes the household module values and restores, for each module key, the last soft-deleted
 *   `module:<id>` row (values set in household module layers after `up` are lost).
 */
export const moveModuleSettingsToHouseholds: Migration = {
    down: async ({ context }) => {
        await context.sequelize.transaction(async (transaction) => {
            await context.sequelize.query(
                "UPDATE `settings` SET `deleted_at` = NOW(3), `updated_at` = NOW(3) " +
                    "WHERE `deleted_at` IS NULL AND `scope` LIKE 'household:%:module:%'",
                { transaction }
            );
            const rows = await context.sequelize.query<SettingRow>(
                "SELECT `id`, `scope`, `key` FROM `settings` WHERE `deleted_at` IS NOT NULL AND `scope` LIKE :prefix " +
                    "ORDER BY `deleted_at` DESC, `id` DESC",
                { replacements: { prefix: `${MODULE_SCOPE_PREFIX}%` }, transaction, type: QueryTypes.SELECT }
            );
            const restored = new Set<string>();
            for (const row of rows) {
                const layerKey = `${row.scope}#${row.key}`;
                if (restored.has(layerKey)) {
                    continue;
                }
                restored.add(layerKey);
                await context.sequelize.query(
                    "UPDATE `settings` SET `deleted_at` = NULL, `updated_at` = NOW(3) WHERE `id` = :id",
                    { replacements: { id: row.id }, transaction }
                );
            }
        });
    },
    name: "202612091000-move-module-settings-to-households",
    up: async ({ context }) => {
        await context.sequelize.transaction(async (transaction) => {
            const moduleRows = await context.sequelize.query<SettingRow>(
                "SELECT `id`, `scope`, `key` FROM `settings` WHERE `deleted_at` IS NULL AND `scope` LIKE :prefix",
                { replacements: { prefix: `${MODULE_SCOPE_PREFIX}%` }, transaction, type: QueryTypes.SELECT }
            );
            const households = await context.sequelize.query<IdRow>(
                "SELECT `id` FROM `households` WHERE `deleted_at` IS NULL",
                { transaction, type: QueryTypes.SELECT }
            );
            for (const row of moduleRows) {
                const moduleId = row.scope.slice(MODULE_SCOPE_PREFIX.length);
                for (const household of households) {
                    await copyValue(context, row, `household:${household.id}:module:${moduleId}`, transaction);
                }
                await context.sequelize.query(
                    "UPDATE `settings` SET `deleted_at` = NOW(3), `updated_at` = NOW(3) WHERE `id` = :id",
                    { replacements: { id: row.id }, transaction }
                );
            }
        });
    }
};

/** Inserts a live row of `scope` holding the same key and JSON value as `row`, unless that scope already sets the key. */
async function copyValue(
    context: QueryInterface,
    row: SettingRow,
    scope: string,
    transaction: Transaction
): Promise<void> {
    const existing = await context.sequelize.query<IdRow>(
        "SELECT `id` FROM `settings` WHERE `deleted_at` IS NULL AND `scope` = :scope AND `key` = :key",
        { replacements: { key: row.key, scope }, transaction, type: QueryTypes.SELECT }
    );
    if (existing.length > 0) {
        return;
    }
    await context.sequelize.query(
        "INSERT INTO `settings` (`id`, `scope`, `key`, `value`, `created_at`, `updated_at`) " +
            "SELECT :id, :scope, `key`, `value`, NOW(3), NOW(3) FROM `settings` WHERE `id` = :sourceId",
        { replacements: { id: v7(), scope, sourceId: row.id }, transaction }
    );
}
