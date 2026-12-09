import type { AmountRewrite } from "@buddy/budget-core";
import type { CreateIncomeRequest, EntityId, RealtimeAction, UpdateIncomeRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined, isPropertyDefined } from "@recursyve/nice-ts-utils";

import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { ParticipantDeletionCascade } from "../../../../../common/household-resources/participant-deletion-cascade";
import { ParticipantLookup } from "../../../../../common/household-resources/participant-lookup";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { IncomeChangeHooks } from "../../../shared/application/registries/income-change-hooks";
import { IncomeDeletionCascade } from "../../../shared/application/registries/income-deletion-cascade";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import { IncomeNotFoundException } from "../../domain/exceptions/income-not-found.exception";
import { UnknownParticipantException } from "../../domain/exceptions/unknown-participant.exception";
import type { Income } from "../../domain/income.domain";
import { IncomeRepository } from "../repositories/income.repository";

/**
 * Use cases of the incomes of a household. Every write locks the household first (`lockWritable`), refuses an amount
 * that is not a multiple of the monthly budget's rounding step (`AMOUNT_NOT_ROUNDED`, suggestion rounded down) and a
 * participant the household does not have (`UNKNOWN_PARTICIPANT`), and is pushed to the household room. Deleting a
 * household or a participant soft-deletes its incomes in the same transaction; deleting incomes runs the
 * {@link IncomeDeletionCascade} (the template contributions taken from them), and changing an income's participant or
 * schedule runs the {@link IncomeChangeHooks}.
 */
@Injectable()
export class IncomesService implements OnModuleInit {
    constructor(
        private readonly incomeRepository: IncomeRepository,
        private readonly participantLookup: ParticipantLookup,
        private readonly roundingService: MonthlyBudgetRoundingService,
        private readonly householdContextResolver: HouseholdContextResolver,
        private readonly householdDeletionCascade: HouseholdDeletionCascade,
        private readonly participantDeletionCascade: ParticipantDeletionCascade,
        private readonly incomeDeletionCascade: IncomeDeletionCascade,
        private readonly incomeChangeHooks: IncomeChangeHooks,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher,
        private readonly idGenerator: IdGenerator,
        private readonly roundingAppliers: MonthlyBudgetRoundingAppliers
    ) {}

    /** Adds an income to a participant of the household. */
    public async create(householdId: EntityId, request: CreateIncomeRequest): Promise<Income> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            await this.roundingService.assertRounded(householdId, request.amountCents, "income", transaction);
            await this.assertParticipant(householdId, request.participantId, transaction);
            const income = await this.incomeRepository.create(
                {
                    amountCents: request.amountCents,
                    householdId,
                    id: this.idGenerator.generate(),
                    name: request.name,
                    participantId: request.participantId,
                    schedule: request.schedule
                },
                { transaction }
            );
            this.publish("created", income, transaction);
            return income;
        });
    }

    /** Soft-deletes the income, with the template contributions taken from it. */
    public async delete(householdId: EntityId, id: EntityId): Promise<void> {
        await this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const income = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            await this.incomeRepository.softDelete(householdId, id, { transaction });
            await this.incomeDeletionCascade.run(householdId, [id], transaction);
            this.publish("deleted", income, transaction);
        });
    }

    public async get(householdId: EntityId, id: EntityId): Promise<Income> {
        return this.findOrThrow(householdId, id);
    }

    /** The household's incomes, by name. */
    public async list(householdId: EntityId): Promise<Income[]> {
        return this.incomeRepository.findAllByHouseholdId(householdId);
    }

    public onModuleInit(): void {
        this.roundingAppliers.register(async (householdId, rounding, transaction) =>
            this.applyRounding(householdId, rounding.incomes, transaction)
        );
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.incomeRepository.softDeleteByHouseholdId(householdId, { transaction })
        );
        this.participantDeletionCascade.register(async (householdId, participantId, transaction) =>
            this.deleteParticipantIncomes(householdId, participantId, transaction)
        );
    }

    /**
     * Changes an income; only the given fields change. A new amount must follow the rounding rule, and a new
     * participant must belong to the household.
     */
    public async update(householdId: EntityId, id: EntityId, request: UpdateIncomeRequest): Promise<Income> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const income = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            const previous = { participantId: income.participantId, schedule: income.schedule };
            if (isPropertyDefined(request, "amountCents")) {
                await this.roundingService.assertRounded(householdId, request.amountCents, "income", transaction);
                income.amountCents = request.amountCents;
            }
            if (isPropertyDefined(request, "participantId")) {
                await this.assertParticipant(householdId, request.participantId, transaction);
                income.participantId = request.participantId;
            }
            income.name = request.name ?? income.name;
            income.schedule = request.schedule ?? income.schedule;
            await this.incomeRepository.update(
                householdId,
                id,
                {
                    amountCents: income.amountCents,
                    name: income.name,
                    participantId: income.participantId,
                    schedule: income.schedule
                },
                { transaction }
            );
            if (isPropertyDefined(request, "participantId") || isPropertyDefined(request, "schedule")) {
                const next = { participantId: income.participantId, schedule: income.schedule };
                await this.incomeChangeHooks.run(householdId, { incomeId: id, next, previous }, transaction);
            }
            this.publish("updated", income, transaction);
            return income;
        });
    }

    /**
     * The participant must belong to the household. It is read `FOR SHARE`: a concurrent deletion of the participant
     * waits for this write, then cascades to the income it wrote.
     */
    /**
     * Writes the new amounts of a rounding rewrite (registered with {@link MonthlyBudgetRoundingAppliers}), each
     * income read `FOR UPDATE` and pushed as updated to the household room.
     */
    private async applyRounding(
        householdId: EntityId,
        rewrites: readonly AmountRewrite[],
        transaction: DatabaseTransactions
    ): Promise<void> {
        for (const rewrite of rewrites) {
            const income = await this.incomeRepository.findById(householdId, rewrite.id, {
                lock: RowLock.Update,
                transaction
            });
            if (!isDefined(income)) {
                continue;
            }
            income.amountCents = rewrite.afterCents;
            await this.incomeRepository.update(
                householdId,
                rewrite.id,
                {
                    amountCents: income.amountCents,
                    name: income.name,
                    participantId: income.participantId,
                    schedule: income.schedule
                },
                { transaction }
            );
            this.publish("updated", income, transaction);
        }
    }

    private async assertParticipant(
        householdId: EntityId,
        participantId: EntityId,
        transaction: DatabaseTransactions
    ): Promise<void> {
        const participant = await this.participantLookup.find(householdId, participantId, {
            lock: RowLock.Share,
            transaction
        });
        if (!isDefined(participant)) {
            throw new UnknownParticipantException();
        }
    }

    /** Soft-deletes the incomes of a participant being deleted, each pushed as deleted to the household room. */
    private async deleteParticipantIncomes(
        householdId: EntityId,
        participantId: EntityId,
        transaction: DatabaseTransactions
    ): Promise<void> {
        const incomes = await this.incomeRepository.findAllByParticipantId(householdId, participantId, {
            lock: RowLock.Update,
            transaction
        });
        if (incomes.length === 0) {
            return;
        }
        await this.incomeRepository.softDeleteByParticipantId(householdId, participantId, { transaction });
        await this.incomeDeletionCascade.run(
            householdId,
            incomes.map((income) => income.id),
            transaction
        );
        for (const income of incomes) {
            this.publish("deleted", income, transaction);
        }
    }

    private async findOrThrow(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Income> {
        const income = await this.incomeRepository.findById(householdId, id, options);
        if (!isDefined(income)) {
            throw new IncomeNotFoundException();
        }
        return income;
    }

    private publish(action: RealtimeAction, income: Income, transaction: DatabaseTransactions): void {
        this.realtimeEventPublisher.publish(
            { action, entity: "income", householdId: income.householdId, id: income.id },
            transaction
        );
    }
}
