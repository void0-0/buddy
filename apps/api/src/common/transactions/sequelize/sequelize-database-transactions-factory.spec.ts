import { Logger } from "@nestjs/common";
import { getConnectionToken } from "@nestjs/sequelize";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import type { Transaction } from "sequelize";
import type { Sequelize } from "sequelize-typescript";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MockDatabaseTransactions } from "../database-transactions.mock";
import { SequelizeDatabaseTransactions } from "./sequelize-database-transactions";
import { SequelizeDatabaseTransactionsFactory } from "./sequelize-database-transactions-factory";
import { toSequelizeTransaction } from "./to-sequelize-transaction";

interface FakeTransaction {
    afterCommit: ReturnType<typeof vi.fn<(hook: () => unknown) => void>>;
    commit: ReturnType<typeof vi.fn<() => Promise<void>>>;
    rollback: ReturnType<typeof vi.fn<() => Promise<void>>>;
}

/**
 * A Sequelize transaction double. Its `afterCommit` hooks are recorded but never run, so a test only passes if the
 * adapter runs the callbacks itself, after `commit()` resolves.
 */
function createFakeTransaction(): FakeTransaction {
    return {
        afterCommit: vi.fn<(hook: () => unknown) => void>(),
        commit: vi.fn<() => Promise<void>>(async () => Promise.resolve()),
        rollback: vi.fn<() => Promise<void>>(async () => Promise.resolve())
    };
}

describe("SequelizeDatabaseTransactionsFactory", () => {
    let factory: SequelizeDatabaseTransactionsFactory;
    let sequelize: Mocked<Sequelize>;
    let fake: FakeTransaction;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(SequelizeDatabaseTransactionsFactory).compile();
        factory = unit;
        sequelize = unitRef.get(getConnectionToken() as string);
        fake = createFakeTransaction();
        sequelize.transaction.mockResolvedValue(fake as unknown as Transaction);
    });

    it("commits and returns the result of the work", async () => {
        expect.hasAssertions();

        await expect(factory.spawn(async () => Promise.resolve("done"))).resolves.toBe("done");

        expect(fake.commit).toHaveBeenCalledTimes(1);
        expect(fake.rollback).not.toHaveBeenCalled();
    });

    it("rolls back and rethrows when the work fails", async () => {
        expect.hasAssertions();

        const failure = new Error("boom");

        await expect(factory.spawn(async () => Promise.reject(failure))).rejects.toBe(failure);

        expect(fake.rollback).toHaveBeenCalledTimes(1);
        expect(fake.commit).not.toHaveBeenCalled();
    });

    it("runs the after-commit callbacks in order, only after the commit", async () => {
        expect.hasAssertions();

        const calls: string[] = [];
        await factory.spawn(async (transaction) => {
            transaction.afterCommit(() => {
                calls.push("first");
            });
            transaction.afterCommit(async () => {
                calls.push("second");
                return Promise.resolve();
            });
            calls.push("work");
            return Promise.resolve();
        });

        expect(calls).toStrictEqual(["work", "first", "second"]);
    });

    it("does not run the after-commit callbacks on a rollback", async () => {
        expect.hasAssertions();

        const callback = vi.fn<() => void>();

        await expect(
            factory.spawn(async (transaction) => {
                transaction.afterCommit(callback);
                return Promise.reject(new Error("boom"));
            })
        ).rejects.toThrow("boom");

        expect(callback).not.toHaveBeenCalled();
    });

    it("does not run the after-commit callbacks when the commit fails", async () => {
        expect.hasAssertions();

        const callback = vi.fn<() => void>();
        fake.commit.mockRejectedValue(new Error("Deadlock found when trying to get lock"));

        await expect(
            factory.spawn(async (transaction) => {
                transaction.afterCommit(callback);
                return Promise.resolve();
            })
        ).rejects.toThrow(/Deadlock/u);

        expect(callback).not.toHaveBeenCalled();
        expect(fake.afterCommit).not.toHaveBeenCalled();
    });

    it("keeps going when an after-commit callback fails, without failing the committed work", async () => {
        expect.hasAssertions();

        const logError = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
        const next = vi.fn<() => void>();

        await expect(
            factory.spawn(async (transaction) => {
                transaction.afterCommit(() => {
                    throw new Error("socket closed");
                });
                transaction.afterCommit(async () => Promise.reject(new Error("bus down")));
                transaction.afterCommit(next);
                return Promise.resolve("done");
            })
        ).resolves.toBe("done");

        expect(next).toHaveBeenCalledTimes(1);
        expect(logError).toHaveBeenCalledTimes(2);

        logError.mockRestore();
    });

    it("joins the transaction given by the caller", async () => {
        expect.hasAssertions();

        const outer = new MockDatabaseTransactions();

        await expect(
            factory.spawn(async (transaction) => Promise.resolve(transaction), { transaction: outer })
        ).resolves.toBe(outer);

        expect(sequelize.transaction).not.toHaveBeenCalled();
        expect(outer.committed).toBe(false);
    });

    it("defers the callbacks of joined work to the commit of the outer transaction", async () => {
        expect.hasAssertions();

        const outer = new SequelizeDatabaseTransactions(fake as unknown as Transaction);
        const callback = vi.fn<() => void>();

        await factory.spawn(
            async (transaction) => {
                transaction.afterCommit(callback);
                return Promise.resolve();
            },
            { transaction: outer }
        );

        expect(callback).not.toHaveBeenCalled();

        await outer.commit();

        expect(callback).toHaveBeenCalledTimes(1);
    });

    it("exposes the Sequelize transaction to the persistence adapters", async () => {
        expect.hasAssertions();

        const exposed = await factory.spawn(async (transaction) =>
            Promise.resolve(toSequelizeTransaction(transaction))
        );

        expect(exposed).toBe(fake);
    });
});

describe("toSequelizeTransaction", () => {
    it("returns undefined without a transaction", () => {
        expect.hasAssertions();
        expect(toSequelizeTransaction(undefined)).toBeUndefined();
    });

    it("unwraps a Sequelize transaction", () => {
        expect.hasAssertions();

        const transaction = createFakeTransaction() as unknown as Transaction;

        expect(toSequelizeTransaction(new SequelizeDatabaseTransactions(transaction))).toBe(transaction);
    });

    it("rejects a transaction from another adapter", () => {
        expect.hasAssertions();
        expect(() => toSequelizeTransaction(new MockDatabaseTransactions())).toThrow(TypeError);
    });
});
