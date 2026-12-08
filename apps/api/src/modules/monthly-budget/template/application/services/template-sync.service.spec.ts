import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { ParticipantDeletionCascade } from "../../../../../common/household-resources/participant-deletion-cascade";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { ExpenseSyncHooks } from "../../../shared/application/registries/expense-sync-hooks";
import { IncomeChangeHooks } from "../../../shared/application/registries/income-change-hooks";
import { IncomeDeletionCascade } from "../../../shared/application/registries/income-deletion-cascade";
import {
    ALEX_ID,
    GROCERIES_ID,
    HOUSEHOLD_ID,
    SALARY_ID,
    SAM_ID,
    WAGES_ID
} from "../../../shared/testing/monthly-budget-state.mock";
import { templateFixture } from "../../../template/testing/template.mock";
import { TemplateRepository } from "../repositories/template.repository";
import { TemplateSyncService } from "./template-sync.service";
import { TemplateWriter } from "./template-writer.service";

const GROCERIES = { expenseId: GROCERIES_ID, expenseKind: "variable" as const };

describe("TemplateSyncService", () => {
    let repository: Mocked<TemplateRepository>;
    let writer: Mocked<TemplateWriter>;
    let expenseHooks: ExpenseSyncHooks;
    let incomeCascade: IncomeDeletionCascade;
    let incomeHooks: IncomeChangeHooks;
    let participantCascade: ParticipantDeletionCascade;
    let householdCascade: HouseholdDeletionCascade;
    let transaction: MockDatabaseTransactions;

    beforeEach(async () => {
        expenseHooks = new ExpenseSyncHooks();
        incomeCascade = new IncomeDeletionCascade();
        incomeHooks = new IncomeChangeHooks();
        participantCascade = new ParticipantDeletionCascade();
        householdCascade = new HouseholdDeletionCascade();
        const { unit, unitRef } = await TestBed.solitary(TemplateSyncService)
            .mock(ExpenseSyncHooks)
            .final(expenseHooks)
            .mock(IncomeDeletionCascade)
            .final(incomeCascade)
            .mock(IncomeChangeHooks)
            .final(incomeHooks)
            .mock(ParticipantDeletionCascade)
            .final(participantCascade)
            .mock(HouseholdDeletionCascade)
            .final(householdCascade)
            .compile();
        unit.onModuleInit();
        repository = unitRef.get(TemplateRepository);
        writer = unitRef.get(TemplateWriter);
        transaction = new MockDatabaseTransactions();
        repository.findByHouseholdId.mockResolvedValue(templateFixture());
    });

    describe("expense created", () => {
        it("gives the expense its line through the writer, which creates the template if needed", async () => {
            expect.hasAssertions();

            await expenseHooks.expenseCreated(HOUSEHOLD_ID, GROCERIES, transaction);

            expect(writer.lockForWrite).toHaveBeenCalledWith(HOUSEHOLD_ID, transaction);
        });
    });

    describe("expense deleted", () => {
        it("soft-deletes its line under the template lock, as a new version", async () => {
            expect.hasAssertions();

            repository.softDeleteLineByExpense.mockResolvedValue(true);

            await expenseHooks.expenseDeleted(HOUSEHOLD_ID, GROCERIES, transaction);

            expect(repository.findByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                lock: RowLock.Update,
                transaction
            });
            expect(repository.softDeleteLineByExpense).toHaveBeenCalledWith(HOUSEHOLD_ID, GROCERIES, { transaction });
            expect(writer.saveVersion).toHaveBeenCalledWith(templateFixture(), transaction);
        });

        it("keeps the version when the expense had no line", async () => {
            expect.hasAssertions();

            repository.softDeleteLineByExpense.mockResolvedValue(false);

            await expenseHooks.expenseDeleted(HOUSEHOLD_ID, GROCERIES, transaction);

            expect(writer.saveVersion).not.toHaveBeenCalled();
        });

        it("does nothing without a template", async () => {
            expect.hasAssertions();

            repository.findByHouseholdId.mockResolvedValue(null);

            await expenseHooks.expenseDeleted(HOUSEHOLD_ID, GROCERIES, transaction);

            expect(repository.softDeleteLineByExpense).not.toHaveBeenCalled();
            expect(writer.saveVersion).not.toHaveBeenCalled();
        });
    });

    describe("participant deleted", () => {
        it("soft-deletes their shares, as a new version", async () => {
            expect.hasAssertions();

            repository.softDeleteSharesByParticipantId.mockResolvedValue(2);

            await participantCascade.run(HOUSEHOLD_ID, ALEX_ID, transaction);

            expect(repository.softDeleteSharesByParticipantId).toHaveBeenCalledWith(HOUSEHOLD_ID, ALEX_ID, {
                transaction
            });
            expect(writer.saveVersion).toHaveBeenCalledWith(templateFixture(), transaction);
        });

        it("keeps the version when they had no share", async () => {
            expect.hasAssertions();

            repository.softDeleteSharesByParticipantId.mockResolvedValue(0);

            await participantCascade.run(HOUSEHOLD_ID, ALEX_ID, transaction);

            expect(writer.saveVersion).not.toHaveBeenCalled();
        });
    });

    describe("incomes deleted", () => {
        it("soft-deletes the contributions taken from them, as a new version", async () => {
            expect.hasAssertions();

            repository.softDeleteContributionsByIncomeIds.mockResolvedValue(3);

            await incomeCascade.run(HOUSEHOLD_ID, [SALARY_ID, WAGES_ID], transaction);

            expect(repository.softDeleteContributionsByIncomeIds).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                [SALARY_ID, WAGES_ID],
                { transaction }
            );
            expect(writer.saveVersion).toHaveBeenCalledWith(templateFixture(), transaction);
        });
    });

    describe("income changed", () => {
        const BIWEEKLY = { anchorDate: "2026-01-09", kind: "biweekly" as const };
        const MONTHLY = { kind: "first" as const };

        it("drops the contributions of the paychecks a biweekly income turned monthly no longer plans", async () => {
            expect.hasAssertions();

            repository.softDeleteIncomeContributions.mockResolvedValue(1);

            await incomeHooks.run(
                HOUSEHOLD_ID,
                {
                    incomeId: WAGES_ID,
                    next: { participantId: SAM_ID, schedule: MONTHLY },
                    previous: { participantId: SAM_ID, schedule: BIWEEKLY }
                },
                transaction
            );

            expect(repository.softDeleteIncomeContributions).toHaveBeenCalledWith(HOUSEHOLD_ID, WAGES_ID, 1, {
                transaction
            });
            expect(writer.saveVersion).toHaveBeenCalledWith(templateFixture(), transaction);
        });

        it("keeps every contribution when the income plans as many paychecks or more", async () => {
            expect.hasAssertions();

            await incomeHooks.run(
                HOUSEHOLD_ID,
                {
                    incomeId: SALARY_ID,
                    next: { participantId: ALEX_ID, schedule: BIWEEKLY },
                    previous: { participantId: ALEX_ID, schedule: MONTHLY }
                },
                transaction
            );

            expect(repository.softDeleteIncomeContributions).not.toHaveBeenCalled();
            expect(writer.saveVersion).not.toHaveBeenCalled();
        });

        it("drops every contribution of an income moved to another participant", async () => {
            expect.hasAssertions();

            repository.softDeleteIncomeContributions.mockResolvedValue(3);

            await incomeHooks.run(
                HOUSEHOLD_ID,
                {
                    incomeId: WAGES_ID,
                    next: { participantId: ALEX_ID, schedule: BIWEEKLY },
                    previous: { participantId: SAM_ID, schedule: BIWEEKLY }
                },
                transaction
            );

            expect(repository.softDeleteIncomeContributions).toHaveBeenCalledWith(HOUSEHOLD_ID, WAGES_ID, 0, {
                transaction
            });
        });
    });

    describe("household deleted", () => {
        it("soft-deletes the template and every row under it, without a new version", async () => {
            expect.hasAssertions();

            await householdCascade.run(HOUSEHOLD_ID, transaction);

            expect(repository.softDeleteByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
            expect(writer.saveVersion).not.toHaveBeenCalled();
        });
    });
});
