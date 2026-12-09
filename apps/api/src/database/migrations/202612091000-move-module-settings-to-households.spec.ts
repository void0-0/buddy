import type { QueryInterface } from "sequelize";
import { describe, expect, it } from "vitest";

import { moveModuleSettingsToHouseholds } from "./202612091000-move-module-settings-to-households";

const HOUSEHOLD_A = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const HOUSEHOLD_B = "019b0e2a-4d5e-7f60-9b7c-8d9e0f1a2b3c";
const MODULE_ROW = {
    id: "019b0e2a-a3b4-75c6-81d2-4d5e6f708192",
    key: "amountRounding",
    scope: "module:monthly-budget"
};
const OLDER_MODULE_ROW = { ...MODULE_ROW, id: "019b0e2a-0000-7000-8000-000000000001" };

interface RecordedQuery {
    readonly replacements: Record<string, string> | undefined;
    readonly sql: string;
}

/** What `down` reads: the soft-deleted module value, then an older one of the same key. */
function downAnswers(sql: string): unknown[] {
    return sql.startsWith("SELECT `id`, `scope`, `key` FROM `settings`") ? [MODULE_ROW, OLDER_MODULE_ROW] : [];
}

/** A query interface answering the migration's reads from fixed rows, recording every query. */
function fakeContext(answers: (sql: string, replacements: Record<string, string> | undefined) => unknown[]): {
    context: QueryInterface;
    queries: RecordedQuery[];
} {
    const queries: RecordedQuery[] = [];
    const context = {
        sequelize: {
            query: async (sql: string, options: { replacements?: Record<string, string> } = {}) => {
                queries.push({ replacements: options.replacements, sql });
                return Promise.resolve(answers(sql, options.replacements));
            },
            transaction: async (work: (transaction: object) => Promise<unknown>) => work({})
        }
    } as unknown as QueryInterface;
    return { context, queries };
}

/** What `up` reads: one module value and two households, household B already setting its own value. */
function upAnswers(sql: string, replacements: Record<string, string> | undefined): unknown[] {
    if (sql.startsWith("SELECT `id`, `scope`, `key` FROM `settings`")) {
        return [MODULE_ROW];
    }
    if (sql.startsWith("SELECT `id` FROM `households`")) {
        return [{ id: HOUSEHOLD_A }, { id: HOUSEHOLD_B }];
    }
    if (sql.startsWith("SELECT `id` FROM `settings`")) {
        return replacements?.["scope"] === `household:${HOUSEHOLD_B}:module:monthly-budget` ? [{ id: "x" }] : [];
    }
    return [];
}

describe("moveModuleSettingsToHouseholds", () => {
    it("copies each module value into the module layer of every household, then soft-deletes it", async () => {
        expect.hasAssertions();

        const { context, queries } = fakeContext(upAnswers);

        await moveModuleSettingsToHouseholds.up({ context, name: moveModuleSettingsToHouseholds.name });

        const inserts = queries.filter((query) => query.sql.startsWith("INSERT INTO `settings`"));

        expect(inserts.map((query) => [query.replacements?.["scope"], query.replacements?.["sourceId"]])).toStrictEqual(
            [[`household:${HOUSEHOLD_A}:module:monthly-budget`, MODULE_ROW.id]]
        );
        expect(inserts[0]?.replacements?.["id"]).toMatch(/^[\da-f]{8}-[\da-f]{4}-7/u);

        const softDeletes = queries.filter((query) =>
            query.sql.startsWith("UPDATE `settings` SET `deleted_at` = NOW(3)")
        );

        expect(softDeletes.map((query) => query.replacements?.["id"])).toStrictEqual([MODULE_ROW.id]);
    });

    it("restores the last soft-deleted value of each module key on the way down", async () => {
        expect.hasAssertions();

        const { context, queries } = fakeContext(downAnswers);

        await moveModuleSettingsToHouseholds.down({ context, name: moveModuleSettingsToHouseholds.name });

        expect(queries[0]?.sql).toContain("`scope` LIKE 'household:%:module:%'");

        const restores = queries.filter((query) => query.sql.includes("`deleted_at` = NULL"));

        expect(restores.map((query) => query.replacements?.["id"])).toStrictEqual([MODULE_ROW.id]);
    });
});
