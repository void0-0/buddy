import { Logger } from "@nestjs/common";
import type { QueryInterface } from "sequelize";
import type { Sequelize } from "sequelize-typescript";
import { memoryStorage } from "umzug";
import type { UmzugStorage } from "umzug";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MigrationRunner } from "./migration-runner";
import type { Migration } from "./migrations/migration";

const queryInterface = { name: "query-interface" } as unknown as QueryInterface;
const sequelize = { getQueryInterface: (): QueryInterface => queryInterface } as unknown as Sequelize;

function createMigration(name: string, calls: string[]): Migration {
    return {
        down: vi.fn<Migration["down"]>(),
        name,
        up: vi.fn<Migration["up"]>(async ({ context }) => {
            calls.push(context === queryInterface ? name : `${name} (wrong context)`);
            return Promise.resolve();
        })
    };
}

describe("MigrationRunner", () => {
    let storage: UmzugStorage;
    let calls: string[];

    beforeEach(() => {
        storage = memoryStorage();
        calls = [];
        vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("applies the pending migrations in order at boot", async () => {
        expect.hasAssertions();

        const migrations = [
            createMigration("202612080000-first", calls),
            createMigration("202612080001-second", calls)
        ];
        await new MigrationRunner(sequelize, { DB_MIGRATE_ON_START: true }, migrations, storage).onModuleInit();

        expect(calls).toStrictEqual(["202612080000-first", "202612080001-second"]);
        await expect(storage.executed({ context: queryInterface })).resolves.toStrictEqual([
            "202612080000-first",
            "202612080001-second"
        ]);
    });

    it("skips the migrations already applied", async () => {
        expect.hasAssertions();

        await storage.logMigration({ context: queryInterface, name: "202612080000-first" });
        const migrations = [
            createMigration("202612080000-first", calls),
            createMigration("202612080001-second", calls)
        ];

        await expect(
            new MigrationRunner(sequelize, { DB_MIGRATE_ON_START: true }, migrations, storage).migrate()
        ).resolves.toStrictEqual(["202612080001-second"]);
        expect(calls).toStrictEqual(["202612080001-second"]);
    });

    it("does nothing at boot when DB_MIGRATE_ON_START is false", async () => {
        expect.hasAssertions();

        const migrations = [createMigration("202612080000-first", calls)];
        await new MigrationRunner(sequelize, { DB_MIGRATE_ON_START: false }, migrations, storage).onModuleInit();

        expect(calls).toStrictEqual([]);
    });

    it("stops at a failing migration and rethrows", async () => {
        expect.hasAssertions();

        const failing: Migration = {
            down: vi.fn<Migration["down"]>(),
            name: "202612080000-failing",
            up: vi.fn<Migration["up"]>(async () => Promise.reject(new Error("syntax error")))
        };
        const migrations = [failing, createMigration("202612080001-second", calls)];

        await expect(
            new MigrationRunner(sequelize, { DB_MIGRATE_ON_START: true }, migrations, storage).onModuleInit()
        ).rejects.toThrow(/syntax error/u);
        expect(calls).toStrictEqual([]);
    });
});
