import { describe, expect, it, vi } from "vitest";

import { MockDatabaseTransactionsFactory } from "./database-transactions-factory.mock";

describe("MockDatabaseTransactionsFactory", () => {
    it("commits, then runs the after-commit callbacks", async () => {
        expect.hasAssertions();

        const factory = new MockDatabaseTransactionsFactory();
        const callback = vi.fn<() => void>();

        await expect(
            factory.spawn(async (transaction) => {
                transaction.afterCommit(callback);
                return Promise.resolve(1);
            })
        ).resolves.toBe(1);

        expect(factory.spawned[0]?.committed).toBe(true);
        expect(callback).toHaveBeenCalledTimes(1);
    });

    it("rolls back without running the after-commit callbacks", async () => {
        expect.hasAssertions();

        const factory = new MockDatabaseTransactionsFactory();
        const callback = vi.fn<() => void>();

        await expect(
            factory.spawn(async (transaction) => {
                transaction.afterCommit(callback);
                return Promise.reject(new Error("boom"));
            })
        ).rejects.toThrow("boom");

        expect(factory.spawned[0]?.rolledBack).toBe(true);
        expect(callback).not.toHaveBeenCalled();
    });

    it("joins the transaction given by the caller", async () => {
        expect.hasAssertions();

        const factory = new MockDatabaseTransactionsFactory();
        const outer = await factory.spawn(async (transaction) => Promise.resolve(transaction));

        await factory.spawn(async () => Promise.resolve(), { transaction: outer });

        expect(factory.spawned).toHaveLength(1);
    });
});
