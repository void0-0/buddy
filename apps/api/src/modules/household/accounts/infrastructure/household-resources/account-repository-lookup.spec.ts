import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { RowLock } from "../../../../../common/persistence/row-lock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { AccountRepository } from "../../application/repositories/account.repository";
import { ACCOUNT_ID, accountFixture, HOUSEHOLD_ID } from "../../testing/account.mock";
import { AccountRepositoryLookup } from "./account-repository-lookup";

describe("AccountRepositoryLookup", () => {
    let lookup: AccountRepositoryLookup;
    let repository: Mocked<AccountRepository>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(AccountRepositoryLookup).compile();
        lookup = unit;
        repository = unitRef.get(AccountRepository);
    });

    it("finds the account under the given lock, as a reference", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();
        repository.findById.mockResolvedValue(accountFixture({ note: "Main bank" }));

        await expect(
            lookup.find(HOUSEHOLD_ID, ACCOUNT_ID, { lock: RowLock.Share, transaction })
        ).resolves.toStrictEqual({ id: ACCOUNT_ID, name: "Joint" });
        expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, {
            lock: RowLock.Share,
            transaction
        });
    });

    it("answers null for an account the household does not have", async () => {
        expect.hasAssertions();

        repository.findById.mockResolvedValue(null);

        await expect(lookup.find(HOUSEHOLD_ID, ACCOUNT_ID)).resolves.toBeNull();
    });

    it("lists the household's accounts as references", async () => {
        expect.hasAssertions();

        repository.findAllByHouseholdId.mockResolvedValue([accountFixture()]);

        await expect(lookup.list(HOUSEHOLD_ID)).resolves.toStrictEqual([{ id: ACCOUNT_ID, name: "Joint" }]);
    });
});
