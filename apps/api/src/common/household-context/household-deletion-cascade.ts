import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../transactions/database-transactions";

/** Soft-deletes the resources one module keeps for a household, inside the transaction deleting the household. */
export type HouseholdDeletionHandler = (householdId: EntityId, transaction: DatabaseTransactions) => Promise<void>;

/**
 * Registry of what deleting a household also deletes. Each household-scoped module registers a handler at startup
 * (`onModuleInit`) that soft-deletes its resources of the household; the households module runs them all in the
 * deleting transaction. Adding a module never touches the households module.
 */
@Injectable()
export class HouseholdDeletionCascade {
    private readonly handlers: HouseholdDeletionHandler[] = [];

    public register(handler: HouseholdDeletionHandler): void {
        this.handlers.push(handler);
    }

    /** Runs every registered handler, in registration order, in `transaction`. */
    public async run(householdId: EntityId, transaction: DatabaseTransactions): Promise<void> {
        for (const handler of this.handlers) {
            await handler(householdId, transaction);
        }
    }
}
