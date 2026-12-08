import { DomainErrorCode } from "@buddy/contracts";
import type { TemplateLine } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { Clock } from "../../../../../common/clock/clock";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { transformToDomain } from "../../../../../common/persistence/transform-to-domain";
import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import {
    ALEX_ID,
    groceriesLineFixture,
    rentLineFixture,
    SALARY_ID,
    SAM_ID,
    stateFixture,
    WAGES_ID
} from "../../../shared/testing/monthly-budget-state.mock";
import { BudgetMonthOverview } from "../../domain/budget-month.domain";
import { BudgetMonthLifecycleException } from "../../domain/exceptions/budget-month-lifecycle.exception";
import { BudgetMonthLineNotFoundException } from "../../domain/exceptions/budget-month-line-not-found.exception";
import { BudgetMonthNotFoundException } from "../../domain/exceptions/budget-month-not-found.exception";
import { BudgetMonthTooFarException } from "../../domain/exceptions/budget-month-too-far.exception";
import { TemplateInvalidException } from "../../domain/exceptions/template-invalid.exception";
import {
    BUDGET_MONTH_ID,
    budgetMonthFixture,
    GROCERIES_TRANSFER_ID,
    HOUSEHOLD_ID,
    lineFixture,
    RENT_TRANSFER_ID
} from "../../testing/budget-month.mock";
import { BudgetMonthRepository } from "../repositories/budget-month.repository";
import { BudgetMonthsService } from "./budget-months.service";

const TORONTO = "America/Toronto";

/** 10:00 on March 10th 2026, in Toronto: March is the current month. */
const NOW = new TZDate(2026, 2, 10, 10, 0, TORONTO);

const UNKNOWN_LINE_ID = "019b0e2a-a3b4-75c6-81d2-4d5e6f708193";

/** The template lines, balanced: groceries split 400 $ for Alex (salary) and 200 $ for Sam (100 $ per paycheck). */
const BALANCED_LINES: TemplateLine[] = [
    rentLineFixture(),
    groceriesLineFixture({
        contributions: [
            { amountCents: 40_000, incomeId: SALARY_ID, occurrenceIndex: 0 },
            { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 0 },
            { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 1 }
        ],
        shares: [
            { amountCents: 40_000, participantId: ALEX_ID },
            { amountCents: 20_000, participantId: SAM_ID }
        ]
    })
];

function overview(month: string, paid: boolean[], archivedAt: Date | null = null): BudgetMonthOverview {
    return transformToDomain(BudgetMonthOverview, {
        archivedAt,
        generatedAt: NOW,
        id: `019b0e2a-0000-7000-8000-${month.replace("-", "").padStart(12, "0")}`,
        lines: paid.map((value, index) => ({ id: `line-${String(index)}`, paid: value })),
        month
    });
}

describe("BudgetMonthsService", () => {
    let service: BudgetMonthsService;
    let repository: Mocked<BudgetMonthRepository>;
    let stateReader: Mocked<MonthlyBudgetStateReader>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let householdContext: Mocked<HouseholdContextResolver>;
    let transactions: MockDatabaseTransactionsFactory;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        let next = 0;
        const { unit, unitRef } = await TestBed.solitary(BudgetMonthsService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .mock(IdGenerator)
            .final({ generate: () => `019b0e2a-0000-7000-8000-${String(next++).padStart(12, "0")}` })
            .mock(Clock)
            .final({ now: () => NOW, today: () => new TZDate(2026, 2, 10, TORONTO) })
            .compile();
        service = unit;
        repository = unitRef.get(BudgetMonthRepository);
        stateReader = unitRef.get(MonthlyBudgetStateReader);
        publisher = unitRef.get(RealtimeEventPublisher);
        householdContext = unitRef.get(HouseholdContextResolver);
        unitRef.get(MonthlyBudgetRoundingService).effectiveRounding.mockResolvedValue("exact");
        stateReader.read.mockResolvedValue(stateFixture(BALANCED_LINES));
        repository.findByMonth.mockResolvedValue(null);
    });

    describe("generate", () => {
        it("reads the template and creates the budget month under the household and month locks", async () => {
            expect.hasAssertions();

            const { budgetMonth } = await service.generate(HOUSEHOLD_ID, "2026-03");
            const transaction = transactions.spawned[0];

            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transaction);
            expect(repository.findByMonth).toHaveBeenCalledWith(HOUSEHOLD_ID, "2026-03", {
                lock: RowLock.Update,
                transaction
            });
            expect(stateReader.read).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
            expect(repository.create).toHaveBeenCalledWith(
                { generatedAt: NOW, householdId: HOUSEHOLD_ID, id: budgetMonth.id, month: "2026-03" },
                { transaction }
            );
        });

        it("groups the transfers by paycheck, sorted by date, and stores them", async () => {
            expect.hasAssertions();

            const { budgetMonth } = await service.generate(HOUSEHOLD_ID, "2026-03");

            expect(budgetMonth.paychecks.map((paycheck) => [paycheck.date, paycheck.participantName])).toStrictEqual([
                ["2026-03-01", "Alex"],
                ["2026-03-06", "Sam"],
                ["2026-03-20", "Sam"]
            ]);
            expect(budgetMonth.paychecks[0]?.lines.map((line) => [line.expenseName, line.amountCents])).toStrictEqual([
                ["Rent", 80_000],
                ["Groceries", 40_000]
            ]);
            expect(repository.createContent).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                budgetMonth.id,
                expect.arrayContaining([expect.objectContaining({ date: "2026-03-01", isSurplus: false })]),
                { transaction: transactions.spawned[0] }
            );
        });

        it("publishes the new budget month after the commit and answers it open", async () => {
            expect.hasAssertions();

            const view = await service.generate(HOUSEHOLD_ID, "2026-03");

            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "created", entity: "budgetMonth", householdId: HOUSEHOLD_ID, id: view.budgetMonth.id },
                transactions.spawned[0]
            );
            expect(view).toStrictEqual(expect.objectContaining({ canRegenerate: true, status: "open" }));
        });

        it("refuses a month after the next one, before any lock", async () => {
            expect.hasAssertions();

            await expect(service.generate(HOUSEHOLD_ID, "2026-05")).rejects.toThrow(BudgetMonthTooFarException);
            expect(transactions.spawned).toHaveLength(0);
            await expect(service.generate(HOUSEHOLD_ID, "2026-04")).resolves.toBeDefined();
        });

        it("makes the third biweekly paycheck of a month a surplus, without transfers", async () => {
            expect.hasAssertions();

            const { budgetMonth } = await service.generate(HOUSEHOLD_ID, "2025-10");
            const samPaychecks = budgetMonth.paychecks.filter((paycheck) => paycheck.participantName === "Sam");

            expect(
                samPaychecks.map((paycheck) => [paycheck.date, paycheck.isSurplus, paycheck.lines.length])
            ).toStrictEqual([
                ["2025-10-03", false, 2],
                ["2025-10-17", false, 2],
                ["2025-10-31", true, 0]
            ]);
        });

        it("refuses an invalid template with its errors, without writing", async () => {
            expect.hasAssertions();

            stateReader.read.mockResolvedValue(stateFixture());

            const error: unknown = await service.generate(HOUSEHOLD_ID, "2026-03").catch((reason: unknown) => reason);

            expect(error).toBeInstanceOf(TemplateInvalidException);
            expect((error as TemplateInvalidException).toResponse()).toStrictEqual({
                code: "TEMPLATE_INVALID",
                errors: [expect.objectContaining({ code: "TEMPLATE_LINE_SHARES_MISMATCH" })],
                message: expect.any(String) as string
            });
            expect(repository.create).not.toHaveBeenCalled();
            expect(repository.createContent).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("generates again a month without paid lines: same budget month, content replaced", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonthFixture());

            const { budgetMonth } = await service.generate(HOUSEHOLD_ID, "2026-03");
            const transaction = transactions.spawned[0];

            expect(budgetMonth.id).toBe(BUDGET_MONTH_ID);
            expect(repository.softDeleteContent).toHaveBeenCalledWith(HOUSEHOLD_ID, BUDGET_MONTH_ID, { transaction });
            expect(repository.create).not.toHaveBeenCalled();
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                BUDGET_MONTH_ID,
                { generatedAt: NOW },
                {
                    transaction
                }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "budgetMonth", householdId: HOUSEHOLD_ID, id: BUDGET_MONTH_ID },
                transaction
            );
        });

        it.each([
            {
                budgetMonth: budgetMonthFixture({}, [lineFixture({ paid: true, paidAt: NOW })]),
                code: DomainErrorCode.BUDGET_MONTH_HAS_PAID_LINES,
                label: "a month with a paid line"
            },
            {
                budgetMonth: budgetMonthFixture({ archivedAt: NOW, month: "2026-02" }),
                code: DomainErrorCode.BUDGET_MONTH_ARCHIVED,
                label: "an archived month"
            },
            {
                budgetMonth: budgetMonthFixture({ month: "2026-02" }, [lineFixture({ paid: true, paidAt: NOW })]),
                code: DomainErrorCode.BUDGET_MONTH_ARCHIVED,
                label: "a past month fully paid (archived as soon as it is over)"
            }
        ])("refuses to generate again $label", async ({ budgetMonth, code }) => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonth);

            await expect(service.generate(HOUSEHOLD_ID, budgetMonth.month)).rejects.toStrictEqual(
                new BudgetMonthLifecycleException(code)
            );
            expect(repository.softDeleteContent).not.toHaveBeenCalled();
            expect(stateReader.read).not.toHaveBeenCalled();
        });
    });

    describe("generateIfMissing", () => {
        it("leaves an existing budget month as it is", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonthFixture());

            await expect(service.generateIfMissing(HOUSEHOLD_ID, "2026-03")).resolves.toBe(false);
            expect(repository.create).not.toHaveBeenCalled();
            expect(stateReader.read).not.toHaveBeenCalled();
        });

        it("generates a missing one", async () => {
            expect.hasAssertions();

            await expect(service.generateIfMissing(HOUSEHOLD_ID, "2026-04")).resolves.toBe(true);
            expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ month: "2026-04" }), {
                transaction: transactions.spawned[0]
            });
        });
    });

    describe("get", () => {
        it("answers the budget month with its state on today", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonthFixture({ month: "2026-02" }));

            await expect(service.get(HOUSEHOLD_ID, "2026-02")).resolves.toStrictEqual(
                expect.objectContaining({ canRegenerate: true, status: "late" })
            );
        });

        it("throws NOT_FOUND for a month not generated", async () => {
            expect.hasAssertions();

            await expect(service.get(HOUSEHOLD_ID, "2026-01")).rejects.toThrow(BudgetMonthNotFoundException);
        });
    });

    describe("list", () => {
        it("answers the months with their counts and state, and the oldest unfinished as the default", async () => {
            expect.hasAssertions();

            repository.findAllOverviews.mockResolvedValue([
                overview("2026-01", [true, true], NOW),
                overview("2026-02", [true, false]),
                overview("2026-03", [false])
            ]);

            const list = await service.list(HOUSEHOLD_ID);

            expect(list.defaultMonth).toBe("2026-02");
            expect(
                list.months.map(({ lineCount, month, paidLineCount, status }) => [
                    month,
                    lineCount,
                    paidLineCount,
                    status
                ])
            ).toStrictEqual([
                ["2026-01", 2, 2, "archived"],
                ["2026-02", 2, 1, "late"],
                ["2026-03", 1, 0, "open"]
            ]);
        });

        it("has no default month without budget months", async () => {
            expect.hasAssertions();

            repository.findAllOverviews.mockResolvedValue([]);

            await expect(service.list(HOUSEHOLD_ID)).resolves.toStrictEqual(
                expect.objectContaining({ defaultMonth: null, months: [] })
            );
        });
    });

    describe("updateLine", () => {
        it("ticks a line of the current month, at the clock's now, and publishes it", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonthFixture());

            const view = await service.updateLine(HOUSEHOLD_ID, "2026-03", RENT_TRANSFER_ID, { paid: true });
            const transaction = transactions.spawned[0];

            expect(repository.findByMonth).toHaveBeenCalledWith(HOUSEHOLD_ID, "2026-03", {
                lock: RowLock.Update,
                transaction
            });
            expect(repository.updateLine).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                RENT_TRANSFER_ID,
                { paid: true, paidAt: NOW },
                { transaction }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "budgetMonthLine", householdId: HOUSEHOLD_ID, id: RENT_TRANSFER_ID },
                transaction
            );
            expect(view.canRegenerate).toBe(false);
            expect(view.status).toBe("open");
        });

        it("never archives the current month, even fully paid", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonthFixture({}, [lineFixture()]));

            const view = await service.updateLine(HOUSEHOLD_ID, "2026-03", RENT_TRANSFER_ID, { paid: true });

            expect(view.status).toBe("open");
            expect(repository.update).not.toHaveBeenCalled();
        });

        it("unticks a line of a late month", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(
                budgetMonthFixture({ month: "2026-02" }, [
                    lineFixture({ paid: true, paidAt: NOW }),
                    lineFixture({ id: GROCERIES_TRANSFER_ID })
                ])
            );

            await service.updateLine(HOUSEHOLD_ID, "2026-02", RENT_TRANSFER_ID, { paid: false });

            expect(repository.updateLine).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                RENT_TRANSFER_ID,
                { paid: false, paidAt: null },
                { transaction: transactions.spawned[0] }
            );
        });

        it("writes nothing when the line is already in the requested state", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonthFixture());

            await service.updateLine(HOUSEHOLD_ID, "2026-03", RENT_TRANSFER_ID, { paid: false });

            expect(repository.updateLine).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("asks to confirm ticking the last unpaid line of a late month, without writing", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(
                budgetMonthFixture({ month: "2026-02" }, [
                    lineFixture(),
                    lineFixture({ id: GROCERIES_TRANSFER_ID, paid: true })
                ])
            );

            await expect(
                service.updateLine(HOUSEHOLD_ID, "2026-02", RENT_TRANSFER_ID, { paid: true })
            ).rejects.toStrictEqual(
                new BudgetMonthLifecycleException(DomainErrorCode.BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED)
            );
            expect(repository.updateLine).not.toHaveBeenCalled();
            expect(repository.update).not.toHaveBeenCalled();
        });

        it("ticks the last unpaid line of a late month and archives it in the same transaction, once confirmed", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(
                budgetMonthFixture({ month: "2026-02" }, [
                    lineFixture(),
                    lineFixture({ id: GROCERIES_TRANSFER_ID, paid: true })
                ])
            );

            const view = await service.updateLine(HOUSEHOLD_ID, "2026-02", RENT_TRANSFER_ID, {
                confirmArchive: true,
                paid: true
            });
            const transaction = transactions.spawned[0];

            expect(transactions.spawned).toHaveLength(1);
            expect(repository.updateLine).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                RENT_TRANSFER_ID,
                { paid: true, paidAt: NOW },
                { transaction }
            );
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                BUDGET_MONTH_ID,
                { archivedAt: NOW },
                {
                    transaction
                }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "budgetMonth", householdId: HOUSEHOLD_ID, id: BUDGET_MONTH_ID },
                transaction
            );
            expect(view).toStrictEqual(
                expect.objectContaining({
                    budgetMonth: expect.objectContaining({ archivedAt: NOW }) as unknown,
                    status: "archived"
                })
            );
        });

        it("refuses unticking a line of an archived month", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(
                budgetMonthFixture({ archivedAt: NOW, month: "2026-02" }, [lineFixture({ paid: true })])
            );

            await expect(
                service.updateLine(HOUSEHOLD_ID, "2026-02", RENT_TRANSFER_ID, { paid: false })
            ).rejects.toStrictEqual(new BudgetMonthLifecycleException(DomainErrorCode.BUDGET_MONTH_ARCHIVED));
            expect(repository.updateLine).not.toHaveBeenCalled();
        });

        it("answers a repeated confirmation on the month it archived as is, without writing", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(
                budgetMonthFixture({ archivedAt: NOW, month: "2026-02" }, [lineFixture({ paid: true, paidAt: NOW })])
            );

            const view = await service.updateLine(HOUSEHOLD_ID, "2026-02", RENT_TRANSFER_ID, {
                confirmArchive: true,
                paid: true
            });

            expect(view.status).toBe("archived");
            expect(repository.updateLine).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("throws NOT_FOUND for a line of another month, and for a month not generated", async () => {
            expect.hasAssertions();

            repository.findByMonth.mockResolvedValue(budgetMonthFixture());

            await expect(service.updateLine(HOUSEHOLD_ID, "2026-03", UNKNOWN_LINE_ID, { paid: true })).rejects.toThrow(
                BudgetMonthLineNotFoundException
            );

            repository.findByMonth.mockResolvedValue(null);

            await expect(service.updateLine(HOUSEHOLD_ID, "2026-03", RENT_TRANSFER_ID, { paid: true })).rejects.toThrow(
                BudgetMonthNotFoundException
            );
        });
    });

    describe("archiveCompleted", () => {
        it("stores archivedAt on the past fully paid months only", async () => {
            expect.hasAssertions();

            repository.findAllOverviews.mockResolvedValue([
                overview("2026-01", [true], NOW),
                overview("2026-02", [true, true]),
                overview("2026-03", [true])
            ]);
            repository.findByMonth.mockResolvedValue(
                budgetMonthFixture({ month: "2026-02" }, [
                    lineFixture({ paid: true }),
                    lineFixture({ id: GROCERIES_TRANSFER_ID, paid: true })
                ])
            );

            await expect(service.archiveCompleted(HOUSEHOLD_ID)).resolves.toStrictEqual(["2026-02"]);
            expect(repository.findByMonth).toHaveBeenCalledTimes(1);
            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transactions.spawned[0]);
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                BUDGET_MONTH_ID,
                { archivedAt: NOW },
                {
                    transaction: transactions.spawned[0]
                }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "budgetMonth", householdId: HOUSEHOLD_ID, id: BUDGET_MONTH_ID },
                transactions.spawned[0]
            );
        });

        it("skips a month unticked meanwhile", async () => {
            expect.hasAssertions();

            repository.findAllOverviews.mockResolvedValue([overview("2026-02", [true])]);
            repository.findByMonth.mockResolvedValue(budgetMonthFixture({ month: "2026-02" }, [lineFixture()]));

            await expect(service.archiveCompleted(HOUSEHOLD_ID)).resolves.toStrictEqual([]);
            expect(repository.update).not.toHaveBeenCalled();
        });
    });

    describe("household deletion", () => {
        it("soft-deletes the household's budget months with it", async () => {
            expect.hasAssertions();

            const cascade = new HouseholdDeletionCascade();
            const { unit, unitRef } = await TestBed.solitary(BudgetMonthsService)
                .mock(HouseholdDeletionCascade)
                .final(cascade)
                .compile();
            unit.onModuleInit();
            const transaction = new MockDatabaseTransactions();

            await cascade.run(HOUSEHOLD_ID, transaction);

            expect(unitRef.get(BudgetMonthRepository).softDeleteByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                transaction
            });
            expect(unitRef.get(RealtimeEventPublisher).publish).not.toHaveBeenCalled();
        });
    });
});
