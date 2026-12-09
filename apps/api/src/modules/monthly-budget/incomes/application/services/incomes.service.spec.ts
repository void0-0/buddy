import { DomainErrorCode } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { ParticipantDeletionCascade } from "../../../../../common/household-resources/participant-deletion-cascade";
import { ParticipantLookup } from "../../../../../common/household-resources/participant-lookup";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { StaticEffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader.mock";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { IncomeChangeHooks } from "../../../shared/application/registries/income-change-hooks";
import { IncomeDeletionCascade } from "../../../shared/application/registries/income-deletion-cascade";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import { AmountNotRoundedException } from "../../../shared/domain/exceptions/amount-not-rounded.exception";
import { IncomeNotFoundException } from "../../domain/exceptions/income-not-found.exception";
import { UnknownParticipantException } from "../../domain/exceptions/unknown-participant.exception";
import {
    HOUSEHOLD_ID,
    INCOME_ID,
    incomeFixture,
    OTHER_PARTICIPANT_ID,
    PARTICIPANT_ID
} from "../../testing/income.mock";
import { IncomeRepository } from "../repositories/income.repository";
import { IncomesService } from "./incomes.service";

const SECOND_INCOME_ID = "019b0e2a-c5d6-77e8-83f4-6f708192a3b4";

const CREATE_REQUEST = {
    amountCents: 200_000,
    name: "Salary",
    participantId: PARTICIPANT_ID,
    schedule: { anchorDate: "2026-01-09", kind: "biweekly" as const }
};

describe("IncomesService", () => {
    let service: IncomesService;
    let repository: Mocked<IncomeRepository>;
    let participants: Mocked<ParticipantLookup>;
    let rounding: Mocked<MonthlyBudgetRoundingService>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let transactions: MockDatabaseTransactionsFactory;
    let householdContext: Mocked<HouseholdContextResolver>;
    let incomeCascade: Mocked<IncomeDeletionCascade>;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        const { unit, unitRef } = await TestBed.solitary(IncomesService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .mock(IdGenerator)
            .final({ generate: () => INCOME_ID })
            .compile();
        service = unit;
        repository = unitRef.get(IncomeRepository);
        participants = unitRef.get(ParticipantLookup);
        rounding = unitRef.get(MonthlyBudgetRoundingService);
        publisher = unitRef.get(RealtimeEventPublisher);
        householdContext = unitRef.get(HouseholdContextResolver);
        incomeCascade = unitRef.get(IncomeDeletionCascade);
        participants.find.mockResolvedValue({ id: PARTICIPANT_ID, name: "Alex", sortOrder: 0 });
    });

    describe("household lock", () => {
        it.each([
            ["create", async (unit: IncomesService) => unit.create(HOUSEHOLD_ID, CREATE_REQUEST)],
            ["update", async (unit: IncomesService) => unit.update(HOUSEHOLD_ID, INCOME_ID, { name: "Bonus" })],
            ["delete", async (unit: IncomesService) => unit.delete(HOUSEHOLD_ID, INCOME_ID)]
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

    describe("cascades", () => {
        async function withRealCascades(): Promise<{
            householdCascade: HouseholdDeletionCascade;
            incomeCascade: Mocked<IncomeDeletionCascade>;
            participantCascade: ParticipantDeletionCascade;
            publisher: Mocked<RealtimeEventPublisher>;
            repository: Mocked<IncomeRepository>;
        }> {
            const householdCascade = new HouseholdDeletionCascade();
            const participantCascade = new ParticipantDeletionCascade();
            const { unit, unitRef } = await TestBed.solitary(IncomesService)
                .mock(HouseholdDeletionCascade)
                .final(householdCascade)
                .mock(ParticipantDeletionCascade)
                .final(participantCascade)
                .compile();
            unit.onModuleInit();
            return {
                householdCascade,
                incomeCascade: unitRef.get(IncomeDeletionCascade),
                participantCascade,
                publisher: unitRef.get(RealtimeEventPublisher),
                repository: unitRef.get(IncomeRepository)
            };
        }

        it("soft-deletes the household's incomes with it, without events", async () => {
            expect.hasAssertions();

            const {
                householdCascade,
                publisher: cascadePublisher,
                repository: cascadeRepository
            } = await withRealCascades();
            const transaction = new MockDatabaseTransactions();

            await householdCascade.run(HOUSEHOLD_ID, transaction);

            expect(cascadeRepository.softDeleteByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
            expect(cascadePublisher.publish).not.toHaveBeenCalled();
        });

        it("soft-deletes a deleted participant's incomes, locked first, and publishes each deletion", async () => {
            expect.hasAssertions();

            const {
                incomeCascade: cascadeIncomes,
                participantCascade,
                publisher: cascadePublisher,
                repository: cascadeRepository
            } = await withRealCascades();
            const transaction = new MockDatabaseTransactions();
            cascadeRepository.findAllByParticipantId.mockResolvedValue([
                incomeFixture(),
                incomeFixture({ id: SECOND_INCOME_ID, name: "Bonus" })
            ]);

            await participantCascade.run(HOUSEHOLD_ID, PARTICIPANT_ID, transaction);

            expect(cascadeRepository.findAllByParticipantId).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, {
                lock: RowLock.Update,
                transaction
            });
            expect(cascadeRepository.softDeleteByParticipantId).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, {
                transaction
            });
            expect(cascadeIncomes.run).toHaveBeenCalledWith(HOUSEHOLD_ID, [INCOME_ID, SECOND_INCOME_ID], transaction);
            expect(cascadePublisher.publish.mock.calls).toStrictEqual([
                [{ action: "deleted", entity: "income", householdId: HOUSEHOLD_ID, id: INCOME_ID }, transaction],
                [{ action: "deleted", entity: "income", householdId: HOUSEHOLD_ID, id: SECOND_INCOME_ID }, transaction]
            ]);
        });

        it("does nothing for a participant without incomes", async () => {
            expect.hasAssertions();

            const { participantCascade, repository: cascadeRepository } = await withRealCascades();
            cascadeRepository.findAllByParticipantId.mockResolvedValue([]);

            await participantCascade.run(HOUSEHOLD_ID, PARTICIPANT_ID, new MockDatabaseTransactions());

            expect(cascadeRepository.softDeleteByParticipantId).not.toHaveBeenCalled();
        });
    });

    describe("concurrent deletion", () => {
        it.each([
            ["update", async (unit: IncomesService) => unit.update(HOUSEHOLD_ID, INCOME_ID, { name: "Wages" })],
            ["delete", async (unit: IncomesService) => unit.delete(HOUSEHOLD_ID, INCOME_ID)]
        ])(
            "reads the row FOR UPDATE to %s it, so a row deleted meanwhile is NOT_FOUND, without event",
            async (_label, write) => {
                expect.hasAssertions();

                repository.findById.mockResolvedValue(null);

                await expect(write(service)).rejects.toThrow(IncomeNotFoundException);
                expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, INCOME_ID, {
                    lock: RowLock.Update,
                    transaction: transactions.spawned[0]
                });
                expect(publisher.publish).not.toHaveBeenCalled();
            }
        );
    });

    describe("create", () => {
        it("creates the income and publishes it to the household room after the commit", async () => {
            expect.hasAssertions();

            const created = incomeFixture({ schedule: CREATE_REQUEST.schedule });
            repository.create.mockResolvedValue(created);

            await expect(service.create(HOUSEHOLD_ID, CREATE_REQUEST)).resolves.toBe(created);

            const transaction = transactions.spawned[0];

            expect(rounding.assertRounded).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                200_000,
                "income",
                transactions.spawned[0]
            );
            expect(participants.find).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, {
                lock: RowLock.Share,
                transaction
            });
            expect(repository.create).toHaveBeenCalledWith(
                { ...CREATE_REQUEST, householdId: HOUSEHOLD_ID, id: INCOME_ID },
                {
                    transaction
                }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "created", entity: "income", householdId: HOUSEHOLD_ID, id: INCOME_ID },
                transaction
            );
        });

        it("refuses a non-conforming amount without writing or publishing", async () => {
            expect.hasAssertions();

            rounding.assertRounded.mockRejectedValue(new AmountNotRoundedException(123_456, "multipleOf5", "floor"));

            await expect(service.create(HOUSEHOLD_ID, CREATE_REQUEST)).rejects.toThrow(AmountNotRoundedException);
            expect(repository.create).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it.each([["unknown"], ["deleted"], ["of another household"]])(
            "refuses a participant %s to the household",
            async () => {
                expect.hasAssertions();

                participants.find.mockResolvedValue(null);

                await expect(service.create(HOUSEHOLD_ID, CREATE_REQUEST)).rejects.toThrow(UnknownParticipantException);
                expect(repository.create).not.toHaveBeenCalled();
            }
        );
    });

    describe("rounding with the effective setting", () => {
        it("answers AMOUNT_NOT_ROUNDED with the amount rounded down for an income", async () => {
            expect.hasAssertions();

            const { unit } = await TestBed.solitary(IncomesService)
                .mock(MonthlyBudgetRoundingService)
                .final(
                    new MonthlyBudgetRoundingService(
                        new StaticEffectiveSettingsReader({ amountRounding: "multipleOf5" })
                    )
                )
                .mock(DatabaseTransactionsFactory)
                .final(new MockDatabaseTransactionsFactory())
                .compile();

            const error: unknown = await unit
                .create(HOUSEHOLD_ID, { ...CREATE_REQUEST, amountCents: 123_456 })
                .catch((reason: unknown) => reason);

            expect(error).toBeInstanceOf(AmountNotRoundedException);
            expect((error as AmountNotRoundedException).toResponse()).toMatchObject({
                amountCents: 123_456,
                code: "AMOUNT_NOT_ROUNDED",
                direction: "floor",
                rounding: "multipleOf5",
                suggestedCents: 123_000
            });
        });
    });

    describe("get", () => {
        it("returns the income of the household", async () => {
            expect.hasAssertions();

            const income = incomeFixture();
            repository.findById.mockResolvedValue(income);

            await expect(service.get(HOUSEHOLD_ID, INCOME_ID)).resolves.toBe(income);
        });

        it("throws NOT_FOUND for an income of another household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.get(HOUSEHOLD_ID, INCOME_ID)).rejects.toThrow(IncomeNotFoundException);
        });
    });

    describe("update", () => {
        it("changes only the given fields, without checking what did not change", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(incomeFixture());

            await expect(service.update(HOUSEHOLD_ID, INCOME_ID, { name: "Wages" })).resolves.toMatchObject({
                amountCents: 200_000,
                name: "Wages",
                participantId: PARTICIPANT_ID
            });
            expect(rounding.assertRounded).not.toHaveBeenCalled();
            expect(participants.find).not.toHaveBeenCalled();
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                INCOME_ID,
                { amountCents: 200_000, name: "Wages", participantId: PARTICIPANT_ID, schedule: { kind: "first" } },
                { transaction: transactions.spawned[0] }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "income", householdId: HOUSEHOLD_ID, id: INCOME_ID },
                transactions.spawned[0]
            );
        });

        it("checks a new amount and a new participant", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(incomeFixture());

            await service.update(HOUSEHOLD_ID, INCOME_ID, {
                amountCents: 150_000,
                participantId: OTHER_PARTICIPANT_ID,
                schedule: { kind: "nthWeekday", n: 2, weekday: "friday" }
            });

            expect(rounding.assertRounded).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                150_000,
                "income",
                transactions.spawned[0]
            );
            expect(participants.find).toHaveBeenCalledWith(HOUSEHOLD_ID, OTHER_PARTICIPANT_ID, {
                lock: RowLock.Share,
                transaction: transactions.spawned[0]
            });
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                INCOME_ID,
                {
                    amountCents: 150_000,
                    name: "Salary",
                    participantId: OTHER_PARTICIPANT_ID,
                    schedule: { kind: "nthWeekday", n: 2, weekday: "friday" }
                },
                { transaction: transactions.spawned[0] }
            );
        });

        it("runs the income change hooks with the participant and schedule before and after", async () => {
            expect.hasAssertions();

            const { unit, unitRef } = await TestBed.solitary(IncomesService)
                .mock(DatabaseTransactionsFactory)
                .final(transactions)
                .compile();
            unitRef
                .get(IncomeRepository)
                .findById.mockResolvedValue(incomeFixture({ schedule: CREATE_REQUEST.schedule }));

            await unit.update(HOUSEHOLD_ID, INCOME_ID, { schedule: { kind: "first" } });

            expect(unitRef.get(IncomeChangeHooks).run).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                {
                    incomeId: INCOME_ID,
                    next: { participantId: PARTICIPANT_ID, schedule: { kind: "first" } },
                    previous: { participantId: PARTICIPANT_ID, schedule: CREATE_REQUEST.schedule }
                },
                transactions.spawned[0]
            );
        });

        it("does not run the income change hooks for a new name or amount", async () => {
            expect.hasAssertions();

            const { unit, unitRef } = await TestBed.solitary(IncomesService)
                .mock(DatabaseTransactionsFactory)
                .final(transactions)
                .compile();
            unitRef.get(IncomeRepository).findById.mockResolvedValue(incomeFixture());

            await unit.update(HOUSEHOLD_ID, INCOME_ID, { amountCents: 150_000, name: "Wages" });

            expect(unitRef.get(IncomeChangeHooks).run).not.toHaveBeenCalled();
        });

        it("refuses a new amount that is not rounded", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(incomeFixture());
            rounding.assertRounded.mockRejectedValue(new AmountNotRoundedException(150_050, "dollar", "floor"));

            await expect(service.update(HOUSEHOLD_ID, INCOME_ID, { amountCents: 150_050 })).rejects.toThrow(
                AmountNotRoundedException
            );
            expect(repository.update).not.toHaveBeenCalled();
        });

        it("refuses moving the income to a participant the household does not have", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(incomeFixture());
            participants.find.mockResolvedValue(null);

            await expect(
                service.update(HOUSEHOLD_ID, INCOME_ID, { participantId: OTHER_PARTICIPANT_ID })
            ).rejects.toThrow(UnknownParticipantException);
            expect(repository.update).not.toHaveBeenCalled();
        });

        it("throws NOT_FOUND without writing", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.update(HOUSEHOLD_ID, INCOME_ID, { name: "Wages" })).rejects.toThrow(
                IncomeNotFoundException
            );
            expect(repository.update).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });
    });

    describe("delete", () => {
        it("soft-deletes the income and publishes it", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(incomeFixture());

            await service.delete(HOUSEHOLD_ID, INCOME_ID);

            expect(repository.softDelete).toHaveBeenCalledWith(HOUSEHOLD_ID, INCOME_ID, {
                transaction: transactions.spawned[0]
            });
            expect(incomeCascade.run).toHaveBeenCalledWith(HOUSEHOLD_ID, [INCOME_ID], transactions.spawned[0]);
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "deleted", entity: "income", householdId: HOUSEHOLD_ID, id: INCOME_ID },
                transactions.spawned[0]
            );
        });

        it("throws NOT_FOUND without deleting", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.delete(HOUSEHOLD_ID, INCOME_ID)).rejects.toThrow(IncomeNotFoundException);
            expect(repository.softDelete).not.toHaveBeenCalled();
            expect(incomeCascade.run).not.toHaveBeenCalled();
        });
    });

    describe("rounding rewrite", () => {
        it("writes each rewritten income amount, locked first, and publishes it", async () => {
            expect.hasAssertions();

            const appliers = new MonthlyBudgetRoundingAppliers();
            const { unit, unitRef } = await TestBed.solitary(IncomesService)
                .mock(MonthlyBudgetRoundingAppliers)
                .final(appliers)
                .compile();
            unit.onModuleInit();
            const incomes = unitRef.get(IncomeRepository);
            incomes.findById.mockResolvedValueOnce(incomeFixture({ amountCents: 200_050 })).mockResolvedValueOnce(null);
            const transaction = new MockDatabaseTransactions();

            await appliers.apply(
                HOUSEHOLD_ID,
                {
                    fixedExpenses: [],
                    incomes: [
                        { afterCents: 200_000, beforeCents: 200_050, id: INCOME_ID },
                        { afterCents: 1000, beforeCents: 1050, id: SECOND_INCOME_ID }
                    ],
                    lines: [],
                    variableExpenses: []
                },
                transaction
            );

            expect(incomes.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, INCOME_ID, {
                lock: RowLock.Update,
                transaction
            });
            expect(incomes.update).toHaveBeenCalledTimes(1);
            expect(incomes.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                INCOME_ID,
                expect.objectContaining({ amountCents: 200_000 }),
                { transaction }
            );
            expect(unitRef.get(RealtimeEventPublisher).publish).toHaveBeenCalledWith(
                { action: "updated", entity: "income", householdId: HOUSEHOLD_ID, id: INCOME_ID },
                transaction
            );
        });
    });
});
