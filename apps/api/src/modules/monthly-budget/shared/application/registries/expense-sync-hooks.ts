import type { ExpenseRef } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";

/** Reacts to an expense created or deleted, inside the transaction that writes it. */
export type ExpenseSyncHandler = (
    householdId: EntityId,
    expense: ExpenseRef,
    transaction: DatabaseTransactions
) => Promise<void>;

/**
 * Registry of what follows the expenses of the monthly budget (the template: a line per expense). The expenses domain
 * runs the handlers in the transaction creating or deleting an expense, after its own write; the template domain
 * registers them at startup (`onModuleInit`), so neither imports the other.
 */
@Injectable()
export class ExpenseSyncHooks {
    private readonly createdHandlers: ExpenseSyncHandler[] = [];
    private readonly deletedHandlers: ExpenseSyncHandler[] = [];

    /** Runs every handler of a created expense, in registration order, in `transaction`. */
    public async expenseCreated(
        householdId: EntityId,
        expense: ExpenseRef,
        transaction: DatabaseTransactions
    ): Promise<void> {
        for (const handler of this.createdHandlers) {
            await handler(householdId, expense, transaction);
        }
    }

    /** Runs every handler of a deleted expense, in registration order, in `transaction`. */
    public async expenseDeleted(
        householdId: EntityId,
        expense: ExpenseRef,
        transaction: DatabaseTransactions
    ): Promise<void> {
        for (const handler of this.deletedHandlers) {
            await handler(householdId, expense, transaction);
        }
    }

    public onCreated(handler: ExpenseSyncHandler): void {
        this.createdHandlers.push(handler);
    }

    public onDeleted(handler: ExpenseSyncHandler): void {
        this.deletedHandlers.push(handler);
    }
}
