import { DomainErrorCode } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { AccountDeletionChecks } from "../../../../../common/household-resources/account-deletion-checks";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { AccountNameAlreadyUsedException } from "../../domain/exceptions/account-name-already-used.exception";
import { AccountNotFoundException } from "../../domain/exceptions/account-not-found.exception";
import { ACCOUNT_ID, accountFixture, HOUSEHOLD_ID } from "../../testing/account.mock";
import { AccountRepository } from "../repositories/account.repository";
import { AccountsService } from "./accounts.service";

describe("AccountsService", () => {
    let service: AccountsService;
    let repository: Mocked<AccountRepository>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let transactions: MockDatabaseTransactionsFactory;
    let householdContext: Mocked<HouseholdContextResolver>;
    let deletionChecks: Mocked<AccountDeletionChecks>;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        const { unit, unitRef } = await TestBed.solitary(AccountsService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .mock(IdGenerator)
            .final({ generate: () => ACCOUNT_ID })
            .compile();
        service = unit;
        repository = unitRef.get(AccountRepository);
        publisher = unitRef.get(RealtimeEventPublisher);
        householdContext = unitRef.get(HouseholdContextResolver);
        deletionChecks = unitRef.get(AccountDeletionChecks);
        repository.existsWithName.mockResolvedValue(false);
    });

    describe("household lock", () => {
        it.each([
            ["create", async (unit: AccountsService) => unit.create(HOUSEHOLD_ID, { name: "Joint" })],
            ["update", async (unit: AccountsService) => unit.update(HOUSEHOLD_ID, ACCOUNT_ID, { note: null })],
            ["delete", async (unit: AccountsService) => unit.delete(HOUSEHOLD_ID, ACCOUNT_ID)]
        ])("locks the household first and refuses to %s when it no longer accepts writes", async (_label, write) => {
            expect.hasAssertions();

            const archived = new ConflictDomainException(DomainErrorCode.HOUSEHOLD_ARCHIVED, "archived");
            householdContext.lockWritable.mockRejectedValue(archived);

            await expect(write(service)).rejects.toBe(archived);
            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transactions.spawned[0]);
            expect(repository.create).not.toHaveBeenCalled();
            expect(repository.update).not.toHaveBeenCalled();
            expect(repository.softDelete).not.toHaveBeenCalled();
        });
    });

    describe("household deletion", () => {
        it("soft-deletes the household's accounts with it", async () => {
            expect.hasAssertions();

            const cascade = new HouseholdDeletionCascade();
            const { unit, unitRef } = await TestBed.solitary(AccountsService)
                .mock(HouseholdDeletionCascade)
                .final(cascade)
                .compile();
            unit.onModuleInit();
            const transaction = new MockDatabaseTransactions();

            await cascade.run(HOUSEHOLD_ID, transaction);

            expect(unitRef.get(AccountRepository).softDeleteByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                transaction
            });
        });
    });

    describe("concurrent deletion", () => {
        it.each([
            ["update", async (unit: AccountsService) => unit.update(HOUSEHOLD_ID, ACCOUNT_ID, { name: "Savings" })],
            ["delete", async (unit: AccountsService) => unit.delete(HOUSEHOLD_ID, ACCOUNT_ID)]
        ])(
            "reads the row FOR UPDATE to %s it, so a row deleted meanwhile is NOT_FOUND, without event",
            async (_label, write) => {
                expect.hasAssertions();

                repository.findById.mockResolvedValue(null);

                await expect(write(service)).rejects.toThrow(AccountNotFoundException);
                expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, {
                    lock: RowLock.Update,
                    transaction: transactions.spawned[0]
                });
                expect(publisher.publish).not.toHaveBeenCalled();
            }
        );
    });

    describe("create", () => {
        it("creates the account without a note and publishes it to the household room", async () => {
            expect.hasAssertions();

            const created = accountFixture();
            repository.create.mockResolvedValue(created);

            await expect(service.create(HOUSEHOLD_ID, { name: "Joint" })).resolves.toBe(created);

            const transaction = transactions.spawned[0];

            expect(repository.create).toHaveBeenCalledWith(
                { householdId: HOUSEHOLD_ID, id: ACCOUNT_ID, name: "Joint", note: null },
                { transaction }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "created", entity: "account", householdId: HOUSEHOLD_ID, id: ACCOUNT_ID },
                transaction
            );
            expect(transaction?.committed).toBe(true);
        });

        it("refuses a name already used in the household", async () => {
            expect.hasAssertions();

            repository.existsWithName.mockResolvedValue(true);

            await expect(service.create(HOUSEHOLD_ID, { name: "JOINT" })).rejects.toThrow(
                AccountNameAlreadyUsedException
            );
            expect(repository.create).not.toHaveBeenCalled();
        });

        it("keeps the given note", async () => {
            expect.hasAssertions();

            repository.create.mockResolvedValue(accountFixture({ note: "Main bank" }));

            await service.create(HOUSEHOLD_ID, { name: "Joint", note: "Main bank" });

            expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ note: "Main bank" }), {
                transaction: transactions.spawned[0]
            });
        });
    });

    describe("get", () => {
        it("returns the account of the household", async () => {
            expect.hasAssertions();

            const account = accountFixture();
            repository.findById.mockResolvedValue(account);

            await expect(service.get(HOUSEHOLD_ID, ACCOUNT_ID)).resolves.toBe(account);
        });

        it("throws NOT_FOUND for an account of another household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.get(HOUSEHOLD_ID, ACCOUNT_ID)).rejects.toThrow(AccountNotFoundException);
        });
    });

    describe("update", () => {
        it("changes only the given fields", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(accountFixture({ note: "Main bank" }));

            await expect(service.update(HOUSEHOLD_ID, ACCOUNT_ID, { name: "Savings" })).resolves.toMatchObject({
                name: "Savings",
                note: "Main bank"
            });
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                ACCOUNT_ID,
                { name: "Savings", note: "Main bank" },
                { transaction: transactions.spawned[0] }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "account", householdId: HOUSEHOLD_ID, id: ACCOUNT_ID },
                transactions.spawned[0]
            );
        });

        it("refuses to rename to a name used by another account", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(accountFixture());
            repository.existsWithName.mockResolvedValue(true);

            await expect(service.update(HOUSEHOLD_ID, ACCOUNT_ID, { name: "Savings" })).rejects.toThrow(
                AccountNameAlreadyUsedException
            );
            expect(repository.existsWithName).toHaveBeenCalledWith(HOUSEHOLD_ID, "Savings", {
                excludeId: ACCOUNT_ID,
                transaction: transactions.spawned[0]
            });
            expect(repository.update).not.toHaveBeenCalled();
        });

        it("clears the note with null", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(accountFixture({ note: "Main bank" }));

            await expect(service.update(HOUSEHOLD_ID, ACCOUNT_ID, { note: null })).resolves.toMatchObject({
                name: "Joint",
                note: null
            });
        });

        it("throws NOT_FOUND without writing", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.update(HOUSEHOLD_ID, ACCOUNT_ID, { name: "Savings" })).rejects.toThrow(
                AccountNotFoundException
            );
            expect(repository.update).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });
    });

    describe("delete", () => {
        it("locks the account, checks no module still uses it, soft-deletes it and publishes it", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(accountFixture());

            await service.delete(HOUSEHOLD_ID, ACCOUNT_ID);

            expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, {
                lock: RowLock.Update,
                transaction: transactions.spawned[0]
            });
            expect(deletionChecks.assertDeletable).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                ACCOUNT_ID,
                transactions.spawned[0]
            );

            expect(repository.softDelete).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, {
                transaction: transactions.spawned[0]
            });
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "deleted", entity: "account", householdId: HOUSEHOLD_ID, id: ACCOUNT_ID },
                transactions.spawned[0]
            );
        });

        it("throws NOT_FOUND without deleting", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.delete(HOUSEHOLD_ID, ACCOUNT_ID)).rejects.toThrow(AccountNotFoundException);
            expect(repository.softDelete).not.toHaveBeenCalled();
        });

        it("refuses to delete an account a module still uses, without writing or publishing", async () => {
            expect.hasAssertions();

            const inUse = new ConflictDomainException(DomainErrorCode.ACCOUNT_IN_USE, "in use");
            repository.findById.mockResolvedValue(accountFixture());
            deletionChecks.assertDeletable.mockRejectedValue(inUse);

            await expect(service.delete(HOUSEHOLD_ID, ACCOUNT_ID)).rejects.toBe(inUse);
            expect(repository.softDelete).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });
    });
});
