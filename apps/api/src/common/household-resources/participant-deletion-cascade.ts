import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../transactions/database-transactions";

/** Soft-deletes the resources one module keeps for a participant, inside the transaction deleting the participant. */
export type ParticipantDeletionHandler = (
    householdId: EntityId,
    participantId: EntityId,
    transaction: DatabaseTransactions
) => Promise<void>;

/**
 * Registry of what deleting a participant also deletes (the monthly budget's incomes...). Each module keeping
 * resources of a participant registers a handler at startup (`onModuleInit`); the participants module runs them all
 * in the deleting transaction, without importing those modules. Bound by the global `HouseholdResourcesModule`.
 */
@Injectable()
export class ParticipantDeletionCascade {
    private readonly handlers: ParticipantDeletionHandler[] = [];

    public register(handler: ParticipantDeletionHandler): void {
        this.handlers.push(handler);
    }

    /** Runs every registered handler, in registration order, in `transaction`. */
    public async run(householdId: EntityId, participantId: EntityId, transaction: DatabaseTransactions): Promise<void> {
        for (const handler of this.handlers) {
            await handler(householdId, participantId, transaction);
        }
    }
}
