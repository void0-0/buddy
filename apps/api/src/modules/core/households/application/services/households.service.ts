import type {
    CreateHouseholdRequest,
    EntityId,
    RealtimeAction,
    SetupStatusResponse,
    UpdateHouseholdRequest
} from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import { Clock } from "../../../../../common/clock/clock";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import type { Household } from "../../domain/household.domain";
import { HouseholdRepository } from "../repositories/household.repository";
import { HouseholdContextService } from "./household-context.service";

/** The household targeted by an archival or a deletion, and the number of active households, read under lock. */
interface LockedHouseholds {
    readonly activeHouseholdCount: number;
    readonly household: Household;
}

/** Use cases of the households: setup status, CRUD, archiving. Every change is pushed to the app room. */
@Injectable()
export class HouseholdsService {
    constructor(
        private readonly householdRepository: HouseholdRepository,
        private readonly householdContext: HouseholdContextService,
        private readonly householdDeletionCascade: HouseholdDeletionCascade,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock
    ) {}

    /**
     * Archives the household. The last active household cannot be archived; archiving an archived household changes
     * nothing (no event).
     */
    public async archive(id: EntityId): Promise<Household> {
        return this.transactionsFactory.spawn(async (transaction) => {
            const { activeHouseholdCount, household } = await this.lockForArchivalOrDeletion(id, transaction);
            if (household.archive(this.clock.now(), activeHouseholdCount)) {
                await this.householdRepository.update(id, { archivedAt: household.archivedAt }, { transaction });
                this.publish("updated", id, transaction);
            }
            return household;
        });
    }

    public async create(request: CreateHouseholdRequest): Promise<Household> {
        return this.transactionsFactory.spawn(async (transaction) => {
            const household = await this.householdRepository.create(
                { id: this.idGenerator.generate(), name: request.name },
                { transaction }
            );
            this.publish("created", household.id, transaction);
            return household;
        });
    }

    /**
     * Soft-deletes the household, archived or not, with the resources every module keeps for it (in the same
     * transaction). The last active household cannot be deleted. The event goes to the app room and to the
     * household's room, so the clients viewing it react.
     */
    public async delete(id: EntityId): Promise<void> {
        await this.transactionsFactory.spawn(async (transaction) => {
            const { activeHouseholdCount, household } = await this.lockForArchivalOrDeletion(id, transaction);
            household.assertDeletable(activeHouseholdCount);
            await this.householdDeletionCascade.run(id, transaction);
            await this.householdRepository.softDelete(id, { transaction });
            this.publish("deleted", id, transaction);
            this.realtimeEventPublisher.publish(
                { action: "deleted", entity: "household", householdId: id, id },
                transaction
            );
        });
    }

    public async get(id: EntityId): Promise<Household> {
        return this.householdContext.findOrThrow(id);
    }

    /** Every household, archived ones included, by name. */
    public async list(): Promise<Household[]> {
        return this.householdRepository.findAll();
    }

    /** The active households, by name. */
    public async listActive(): Promise<Household[]> {
        return this.householdRepository.findAllActive();
    }

    public async rename(id: EntityId, request: UpdateHouseholdRequest): Promise<Household> {
        return this.transactionsFactory.spawn(async (transaction) => {
            const household = await this.householdContext.findOrThrow(id, { lock: RowLock.Update, transaction });
            household.rename(request.name);
            await this.householdRepository.update(id, { name: household.name }, { transaction });
            this.publish("updated", id, transaction);
            return household;
        });
    }

    /** The setup is required while no household exists. */
    public async setupStatus(): Promise<SetupStatusResponse> {
        const householdCount = await this.householdRepository.count();
        return { setupRequired: householdCount === 0 };
    }

    /** Makes an archived household active again. Unarchiving an active household changes nothing (no event). */
    public async unarchive(id: EntityId): Promise<Household> {
        return this.transactionsFactory.spawn(async (transaction) => {
            const household = await this.householdContext.findOrThrow(id, { lock: RowLock.Update, transaction });
            if (household.unarchive()) {
                await this.householdRepository.update(id, { archivedAt: null }, { transaction });
                this.publish("updated", id, transaction);
            }
            return household;
        });
    }

    /**
     * Locks the active households and the target in one read (one consistent lock order), and returns the target with
     * the number of active households. Throws the household context errors when the target does not exist.
     */
    private async lockForArchivalOrDeletion(
        id: EntityId,
        transaction: DatabaseTransactions
    ): Promise<LockedHouseholds> {
        const locked = await this.householdRepository.findAllActiveOrWithId(id, { lock: RowLock.Update, transaction });
        const household =
            locked.find((candidate) => candidate.id === id) ??
            (await this.householdContext.findOrThrow(id, { transaction }));
        return {
            activeHouseholdCount: locked.filter((candidate) => !candidate.isArchived()).length,
            household
        };
    }

    /** Households are app-wide: their events go to the app room, without `householdId`. */
    private publish(action: RealtimeAction, id: EntityId, transaction: DatabaseTransactions): void {
        this.realtimeEventPublisher.publish({ action, entity: "household", id }, transaction);
    }
}
