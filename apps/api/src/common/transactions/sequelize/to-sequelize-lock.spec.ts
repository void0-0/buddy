import { Transaction } from "sequelize";
import { describe, expect, it } from "vitest";

import { RowLock } from "../../persistence/row-lock";
import { toSequelizeLock } from "./to-sequelize-lock";

describe("toSequelizeLock", () => {
    it.each([
        [RowLock.Share, Transaction.LOCK.SHARE],
        [RowLock.Update, Transaction.LOCK.UPDATE],
        [undefined, undefined]
    ])("maps %s", (lock, expected) => {
        expect.hasAssertions();

        expect(toSequelizeLock(lock)).toBe(expected);
    });
});
