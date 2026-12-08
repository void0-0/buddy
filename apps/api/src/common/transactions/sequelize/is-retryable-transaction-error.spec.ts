import { DatabaseError } from "sequelize";
import { describe, expect, it } from "vitest";

import { isRetryableTransactionError } from "./is-retryable-transaction-error";

function mysqlError(errno: number): Error {
    return Object.assign(new Error(`MySQL error ${errno}`), { errno, sql: "UPDATE" });
}

describe("isRetryableTransactionError", () => {
    it.each([1213, 1205])("retries a Sequelize error wrapping MySQL errno %i", (errno) => {
        expect.hasAssertions();

        expect(isRetryableTransactionError(new DatabaseError(mysqlError(errno) as never))).toBe(true);
    });

    it("retries a raw driver error", () => {
        expect.hasAssertions();

        expect(isRetryableTransactionError(mysqlError(1213))).toBe(true);
    });

    it.each([
        ["a duplicate entry", new DatabaseError(mysqlError(1062) as never)],
        ["a plain error", new Error("Deadlock found when trying to get lock")],
        ["a non-error", "1213"],
        ["nothing", undefined]
    ])("does not retry %s", (_label, error) => {
        expect.hasAssertions();

        expect(isRetryableTransactionError(error)).toBe(false);
    });
});
