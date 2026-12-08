import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";

/** Soft-deletes what a domain keeps for some incomes, inside the transaction deleting them. */
export type IncomeDeletionHandler = (
    householdId: EntityId,
    incomeIds: readonly EntityId[],
    transaction: DatabaseTransactions
) => Promise<void>;

/**
 * Registry of what deleting incomes also deletes (the template contributions taken from their paychecks). The incomes
 * domain runs it when it deletes an income, or the incomes of a deleted participant; the template domain registers
 * its handler at startup (`onModuleInit`), so neither imports the other.
 */
@Injectable()
export class IncomeDeletionCascade {
    private readonly handlers: IncomeDeletionHandler[] = [];

    public register(handler: IncomeDeletionHandler): void {
        this.handlers.push(handler);
    }

    /** Runs every registered handler, in registration order, in `transaction`. Does nothing without incomes. */
    public async run(
        householdId: EntityId,
        incomeIds: readonly EntityId[],
        transaction: DatabaseTransactions
    ): Promise<void> {
        if (incomeIds.length === 0) {
            return;
        }
        for (const handler of this.handlers) {
            await handler(householdId, incomeIds, transaction);
        }
    }
}
