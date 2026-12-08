import type { CreateParticipantRequest, EntityId, RealtimeAction, UpdateParticipantRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined, isPropertyDefined } from "@recursyve/nice-ts-utils";

import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { ParticipantDeletionCascade } from "../../../../../common/household-resources/participant-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { ParticipantNameAlreadyUsedException } from "../../domain/exceptions/participant-name-already-used.exception";
import { ParticipantNotFoundException } from "../../domain/exceptions/participant-not-found.exception";
import { Participant } from "../../domain/participant.domain";
import type { NameLookupOptions } from "../repositories/options/name-lookup.options";
import { ParticipantRepository } from "../repositories/participant.repository";

/**
 * Use cases of the participants of a household. Every write locks the household first (`lockWritable`), so it fails
 * on an archived or deleted household even if the guard checked it before. Every change is pushed to the household
 * room. Deleting a household soft-deletes its participants; deleting a participant soft-deletes what other modules keep
 * for it (`ParticipantDeletionCascade`: the monthly budget's incomes).
 */
@Injectable()
export class ParticipantsService implements OnModuleInit {
    constructor(
        private readonly participantRepository: ParticipantRepository,
        private readonly householdContextResolver: HouseholdContextResolver,
        private readonly householdDeletionCascade: HouseholdDeletionCascade,
        private readonly participantDeletionCascade: ParticipantDeletionCascade,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher,
        private readonly idGenerator: IdGenerator
    ) {}

    /** Adds a participant; without `sortOrder`, it goes last. Its name must be free in the household. */
    public async create(householdId: EntityId, request: CreateParticipantRequest): Promise<Participant> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            await this.assertNameFree(householdId, request.name, { transaction });
            const sortOrder = request.sortOrder ?? (await this.nextSortOrder(householdId, transaction));
            const participant = await this.participantRepository.create(
                { householdId, id: this.idGenerator.generate(), name: request.name, sortOrder },
                { transaction }
            );
            this.publish("created", participant, transaction);
            return participant;
        });
    }

    /**
     * Soft-deletes the participant, with what other modules keep for it (its incomes), in the same transaction. The
     * participant row is locked first, so a concurrent write referring to it (reading it `FOR SHARE`) either commits
     * before (and its rows are cascaded) or sees it deleted.
     */
    public async delete(householdId: EntityId, id: EntityId): Promise<void> {
        await this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const participant = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            await this.participantDeletionCascade.run(householdId, id, transaction);
            await this.participantRepository.softDelete(householdId, id, { transaction });
            this.publish("deleted", participant, transaction);
        });
    }

    public async get(householdId: EntityId, id: EntityId): Promise<Participant> {
        return this.findOrThrow(householdId, id);
    }

    /** The household's participants, by `sortOrder`, then name. */
    public async list(householdId: EntityId): Promise<Participant[]> {
        return this.participantRepository.findAllByHouseholdId(householdId);
    }

    public onModuleInit(): void {
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.participantRepository.softDeleteByHouseholdId(householdId, { transaction })
        );
    }

    /** Renames or moves a participant (a new `sortOrder` reorders the list); only the given fields change. */
    public async update(householdId: EntityId, id: EntityId, request: UpdateParticipantRequest): Promise<Participant> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const participant = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            if (isPropertyDefined(request, "name")) {
                await this.assertNameFree(householdId, request.name, { excludeId: id, transaction });
                participant.name = request.name;
            }
            participant.sortOrder = request.sortOrder ?? participant.sortOrder;
            await this.participantRepository.update(
                householdId,
                id,
                { name: participant.name, sortOrder: participant.sortOrder },
                { transaction }
            );
            this.publish("updated", participant, transaction);
            return participant;
        });
    }

    private async assertNameFree(householdId: EntityId, name: string, options: NameLookupOptions): Promise<void> {
        if (await this.participantRepository.existsWithName(householdId, name, options)) {
            throw new ParticipantNameAlreadyUsedException();
        }
    }

    private async findOrThrow(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Participant> {
        const participant = await this.participantRepository.findById(householdId, id, options);
        if (!isDefined(participant)) {
            throw new ParticipantNotFoundException();
        }
        return participant;
    }

    /** The `sortOrder` after the last participant, read under lock so concurrent appends do not collide. */
    private async nextSortOrder(householdId: EntityId, transaction: DatabaseTransactions): Promise<number> {
        const last = await this.participantRepository.findLastSortOrder(householdId, {
            lock: RowLock.Update,
            transaction
        });
        return Participant.nextSortOrder(last);
    }

    private publish(action: RealtimeAction, participant: Participant, transaction: DatabaseTransactions): void {
        this.realtimeEventPublisher.publish(
            { action, entity: "participant", householdId: participant.householdId, id: participant.id },
            transaction
        );
    }
}
