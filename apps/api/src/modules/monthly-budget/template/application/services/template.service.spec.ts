import { DomainErrorCode } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { MonthlyBudgetResourcesReader } from "../../../shared/application/ports/monthly-budget-resources-reader";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import { AmountNotRoundedException } from "../../../shared/domain/exceptions/amount-not-rounded.exception";
import {
    ALEX_ID,
    GROCERIES_LINE_ID,
    groceriesLineFixture,
    HOUSEHOLD_ID,
    RENT_LINE_ID,
    rentLineFixture,
    resourcesFixture,
    SALARY_ID,
    SAM_ID,
    WAGES_ID
} from "../../../shared/testing/monthly-budget-state.mock";
import { templateFixture } from "../../../template/testing/template.mock";
import { TemplateUpdateInvalidException } from "../../domain/exceptions/template-update-invalid.exception";
import { TemplateVersionConflictException } from "../../domain/exceptions/template-version-conflict.exception";
import { TemplateRepository } from "../repositories/template.repository";
import { TemplateWriter } from "./template-writer.service";
import { TemplateService } from "./template.service";

const UNKNOWN_LINE_ID = "019b0e2a-4d5e-7f60-8b7c-8d9e0f1a2b3d";

const BALANCED_GROCERIES = {
    contributions: [
        { amountCents: 40_000, incomeId: SALARY_ID, occurrenceIndex: 0 },
        { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 0 },
        { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 1 }
    ],
    id: GROCERIES_LINE_ID,
    shares: [
        { amountCents: 40_000, participantId: ALEX_ID },
        { amountCents: 20_000, participantId: SAM_ID }
    ]
};

describe("TemplateService", () => {
    let service: TemplateService;
    let repository: Mocked<TemplateRepository>;
    let writer: Mocked<TemplateWriter>;
    let householdContext: Mocked<HouseholdContextResolver>;
    let rounding: Mocked<MonthlyBudgetRoundingService>;
    let transactions: MockDatabaseTransactionsFactory;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        const { unit, unitRef } = await TestBed.solitary(TemplateService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .compile();
        service = unit;
        repository = unitRef.get(TemplateRepository);
        writer = unitRef.get(TemplateWriter);
        householdContext = unitRef.get(HouseholdContextResolver);
        unitRef.get(MonthlyBudgetResourcesReader).read.mockResolvedValue(resourcesFixture());
        rounding = unitRef.get(MonthlyBudgetRoundingService);
        rounding.effectiveRounding.mockResolvedValue("exact");
        writer.toAmounts.mockImplementation((line) => ({
            contributions: line.contributions.map((contribution) => ({ ...contribution, id: "contribution" })),
            shares: line.shares.map((share) => ({ ...share, id: "share" }))
        }));
    });

    describe("get", () => {
        it("creates a missing template on an active household, under the household lock", async () => {
            expect.hasAssertions();

            repository.findByHouseholdId.mockResolvedValue(null);
            writer.lockForWrite.mockResolvedValue({
                resources: resourcesFixture(),
                storedVersion: 0,
                template: templateFixture({ version: 0 })
            });

            const snapshot = await service.get({ archived: false, id: HOUSEHOLD_ID });

            // The first transaction only reads; the second one creates the template.
            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transactions.spawned[1]);
            expect(writer.lockForWrite).toHaveBeenCalledWith(HOUSEHOLD_ID, transactions.spawned[1]);
            expect(snapshot.version).toBe(0);
            expect(snapshot.lines.map((line) => line.id)).toStrictEqual([RENT_LINE_ID, GROCERIES_LINE_ID]);
            // The groceries line is still at 0: the template is invalid until its amounts are entered.
            expect(snapshot.validation).toStrictEqual([
                {
                    actualCents: 0,
                    code: DomainErrorCode.TEMPLATE_LINE_SHARES_MISMATCH,
                    expectedCents: 60_000,
                    lineId: GROCERIES_LINE_ID
                }
            ]);
        });

        it("reads a complete template without writing, resources and template from one snapshot", async () => {
            expect.hasAssertions();

            repository.findByHouseholdId.mockResolvedValue(
                templateFixture({ lines: [rentLineFixture(), groceriesLineFixture(BALANCED_GROCERIES)] })
            );

            const snapshot = await service.get({ archived: false, id: HOUSEHOLD_ID });

            expect(transactions.spawned).toHaveLength(1);
            expect(repository.findByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                transaction: transactions.spawned[0]
            });
            expect(writer.lockForWrite).not.toHaveBeenCalled();
            expect(snapshot).toStrictEqual(
                expect.objectContaining({ householdId: HOUSEHOLD_ID, validation: [], version: 3 })
            );
        });

        it("answers an archived household's template as stored, without creating anything", async () => {
            expect.hasAssertions();

            repository.findByHouseholdId.mockResolvedValue(null);

            const snapshot = await service.get({ archived: true, id: HOUSEHOLD_ID });

            expect(householdContext.lockWritable).not.toHaveBeenCalled();
            expect(writer.lockForWrite).not.toHaveBeenCalled();
            expect(snapshot.lines).toStrictEqual([]);
            expect(snapshot.version).toBe(0);
            expect(snapshot.validation.map((error) => error.code)).toStrictEqual([
                DomainErrorCode.TEMPLATE_MISSING_LINE,
                DomainErrorCode.TEMPLATE_MISSING_LINE
            ]);
        });

        it("reports amounts the effective rounding refuses", async () => {
            expect.hasAssertions();

            const { unit, unitRef } = await TestBed.solitary(TemplateService)
                .mock(DatabaseTransactionsFactory)
                .final(new MockDatabaseTransactionsFactory())
                .compile();
            unitRef.get(MonthlyBudgetResourcesReader).read.mockResolvedValue(resourcesFixture());
            unitRef.get(MonthlyBudgetRoundingService).effectiveRounding.mockResolvedValue("multipleOf5");
            unitRef.get(TemplateRepository).findByHouseholdId.mockResolvedValue(
                templateFixture({
                    lines: [
                        rentLineFixture(),
                        groceriesLineFixture({
                            contributions: [
                                { amountCents: 40_100, incomeId: SALARY_ID, occurrenceIndex: 0 },
                                { amountCents: 9_950, incomeId: WAGES_ID, occurrenceIndex: 0 },
                                { amountCents: 9_950, incomeId: WAGES_ID, occurrenceIndex: 1 }
                            ],
                            shares: [
                                { amountCents: 40_100, participantId: ALEX_ID },
                                { amountCents: 19_900, participantId: SAM_ID }
                            ]
                        })
                    ]
                })
            );

            const snapshot = await unit.get({ archived: false, id: HOUSEHOLD_ID });

            expect(snapshot.validation).toHaveLength(5);
            expect(snapshot.validation.every((error) => error.code === DomainErrorCode.AMOUNT_NOT_ROUNDED)).toBe(true);
            expect(snapshot.validation[0]).toStrictEqual(
                expect.objectContaining({
                    direction: "ceil",
                    suggestedCents: 40_500,
                    target: { kind: "share", lineId: GROCERIES_LINE_ID, participantId: ALEX_ID }
                })
            );
        });
    });

    describe("update", () => {
        beforeEach(() => {
            writer.lockForWrite.mockResolvedValue({
                resources: resourcesFixture(),
                storedVersion: 3,
                template: templateFixture()
            });
        });

        it("refuses a stale version with the current one, without writing", async () => {
            expect.hasAssertions();

            const error: unknown = await service
                .update(HOUSEHOLD_ID, { lines: [BALANCED_GROCERIES], version: 2 })
                .catch((reason: unknown) => reason);

            expect(error).toBeInstanceOf(TemplateVersionConflictException);
            expect((error as TemplateVersionConflictException).toResponse()).toStrictEqual({
                code: "TEMPLATE_VERSION_CONFLICT",
                currentVersion: 3,
                message: expect.any(String) as string
            });
            expect(repository.syncLineAmounts).not.toHaveBeenCalled();
            expect(writer.saveVersion).not.toHaveBeenCalled();
            expect(transactions.spawned[0]?.rolledBack).toBe(true);
        });

        it("reports the stored version when the lock added a line in the rolled-back transaction", async () => {
            expect.hasAssertions();

            writer.lockForWrite.mockResolvedValue({
                resources: resourcesFixture(),
                storedVersion: 3,
                template: templateFixture({ version: 4 })
            });

            await expect(
                service.update(HOUSEHOLD_ID, { lines: [BALANCED_GROCERIES], version: 2 })
            ).rejects.toStrictEqual(new TemplateVersionConflictException(3));
        });

        it("refuses lines the template does not plan, without writing", async () => {
            expect.hasAssertions();

            const error: unknown = await service
                .update(HOUSEHOLD_ID, { lines: [{ contributions: [], id: UNKNOWN_LINE_ID, shares: [] }], version: 3 })
                .catch((reason: unknown) => reason);

            expect(error).toBeInstanceOf(TemplateUpdateInvalidException);
            expect((error as TemplateUpdateInvalidException).toResponse()).toMatchObject({
                code: "TEMPLATE_UPDATE_INVALID",
                unknownLineIds: [UNKNOWN_LINE_ID]
            });
            expect(repository.syncLineAmounts).not.toHaveBeenCalled();
        });

        it("replaces the amounts of the listed lines only, saves a new version and answers it", async () => {
            expect.hasAssertions();

            writer.saveVersion.mockImplementation(async (template) => {
                template.version += 1;
                return Promise.resolve();
            });

            const snapshot = await service.update(HOUSEHOLD_ID, { lines: [BALANCED_GROCERIES], version: 3 });
            const transaction = transactions.spawned[0];

            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transaction);
            expect(repository.syncLineAmounts).toHaveBeenCalledTimes(1);
            expect(repository.syncLineAmounts).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                GROCERIES_LINE_ID,
                {
                    contributions: BALANCED_GROCERIES.contributions.map((contribution) => ({
                        ...contribution,
                        id: "contribution"
                    })),
                    shares: BALANCED_GROCERIES.shares.map((share) => ({ ...share, id: "share" }))
                },
                { transaction }
            );
            expect(writer.saveVersion).toHaveBeenCalledWith(expect.objectContaining({ version: 4 }), transaction);
            expect(snapshot).toStrictEqual(
                expect.objectContaining({
                    lines: [rentLineFixture(), { ...groceriesLineFixture(), ...BALANCED_GROCERIES }],
                    validation: [],
                    version: 4
                })
            );
        });

        it("refuses a changed share or contribution the household's rounding refuses, without writing", async () => {
            expect.hasAssertions();

            rounding.effectiveRounding.mockResolvedValue("dollar");

            const error: unknown = await service
                .update(HOUSEHOLD_ID, {
                    lines: [
                        {
                            ...BALANCED_GROCERIES,
                            shares: [
                                { amountCents: 40_050, participantId: ALEX_ID },
                                { amountCents: 19_950, participantId: SAM_ID }
                            ]
                        }
                    ],
                    version: 3
                })
                .catch((reason: unknown) => reason);

            expect(error).toBeInstanceOf(AmountNotRoundedException);
            expect((error as AmountNotRoundedException).toResponse()).toMatchObject({
                amountCents: 40_050,
                direction: "ceil",
                rounding: "dollar",
                suggestedCents: 40_100
            });
            expect(rounding.effectiveRounding).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                lock: RowLock.Share,
                transaction: transactions.spawned[0]
            });
            expect(repository.syncLineAmounts).not.toHaveBeenCalled();
            expect(transactions.spawned[0]?.rolledBack).toBe(true);
        });

        it("accepts an amount left as stored even when the rounding refuses it", async () => {
            expect.hasAssertions();

            rounding.effectiveRounding.mockResolvedValue("dollar");
            // The rent line still holds 800.50 / 399.50 from before the rounding change (an unarchived household).
            const oldRent = rentLineFixture({
                contributions: [
                    { amountCents: 80_050, incomeId: SALARY_ID, occurrenceIndex: 0 },
                    { amountCents: 19_950, incomeId: WAGES_ID, occurrenceIndex: 0 },
                    { amountCents: 20_000, incomeId: WAGES_ID, occurrenceIndex: 1 }
                ],
                shares: [
                    { amountCents: 80_050, participantId: ALEX_ID },
                    { amountCents: 39_950, participantId: SAM_ID }
                ]
            });
            writer.lockForWrite.mockResolvedValue({
                resources: resourcesFixture(),
                storedVersion: 3,
                template: templateFixture({ lines: [oldRent, groceriesLineFixture()] })
            });

            await service.update(HOUSEHOLD_ID, {
                lines: [
                    BALANCED_GROCERIES,
                    { contributions: oldRent.contributions, id: RENT_LINE_ID, shares: oldRent.shares }
                ],
                version: 3
            });

            expect(repository.syncLineAmounts).toHaveBeenCalledTimes(2);
        });

        it("saves an unbalanced template: its validation reports it", async () => {
            expect.hasAssertions();

            const snapshot = await service.update(HOUSEHOLD_ID, {
                lines: [{ ...BALANCED_GROCERIES, shares: [{ amountCents: 40_000, participantId: ALEX_ID }] }],
                version: 3
            });

            expect(repository.syncLineAmounts).toHaveBeenCalledTimes(1);
            expect(snapshot.validation.map((error) => error.code)).toContain(
                DomainErrorCode.TEMPLATE_LINE_SHARES_MISMATCH
            );
        });
    });

    describe("autoBalance", () => {
        it("drafts a proposal for the whole template without saving anything", async () => {
            expect.hasAssertions();

            repository.findByHouseholdId.mockResolvedValue(templateFixture());

            const proposal = await service.autoBalance(HOUSEHOLD_ID, {
                distribution: "equal",
                keptParticipantIds: [],
                target: { kind: "template" }
            });

            expect(proposal.issues).toStrictEqual([]);
            expect(proposal.lines.find((line) => line.id === GROCERIES_LINE_ID)?.shares).toStrictEqual([
                { amountCents: 30_000, participantId: ALEX_ID },
                { amountCents: 30_000, participantId: SAM_ID }
            ]);
            // Nothing is written: no household or template lock, no saved amounts.
            expect(householdContext.lockWritable).not.toHaveBeenCalled();
            expect(writer.lockForWrite).not.toHaveBeenCalled();
        });

        it("reports a line it cannot balance", async () => {
            expect.hasAssertions();

            repository.findByHouseholdId.mockResolvedValue(templateFixture());

            const proposal = await service.autoBalance(HOUSEHOLD_ID, {
                distribution: "prorata",
                keptParticipantIds: [],
                target: { kind: "line", lineId: UNKNOWN_LINE_ID }
            });

            expect(proposal).toStrictEqual({
                issues: [{ code: "AUTO_BALANCE_UNKNOWN_LINE", lineId: UNKNOWN_LINE_ID }],
                lines: []
            });
        });
    });
});
