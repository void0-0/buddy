import type { EntityId, IncomeSchedule } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";

/** What an income looked like before and after a change of its participant or schedule. */
export interface IncomeChange {
    readonly incomeId: EntityId;
    readonly next: IncomeChangeState;
    readonly previous: IncomeChangeState;
}

/** Reacts to an income whose participant or schedule changed, inside the transaction changing it. */
export type IncomeChangeHandler = (
    householdId: EntityId,
    change: IncomeChange,
    transaction: DatabaseTransactions
) => Promise<void>;

/** The parts of an income other domains follow. */
export interface IncomeChangeState {
    readonly participantId: EntityId;
    readonly schedule: IncomeSchedule;
}

/**
 * Registry of what follows a change of an income's participant or schedule (the template drops the contributions
 * the income can no longer fund). The incomes domain runs it after its write; the template domain registers its
 * handler at startup (`onModuleInit`), so neither imports the other.
 */
@Injectable()
export class IncomeChangeHooks {
    private readonly handlers: IncomeChangeHandler[] = [];

    public register(handler: IncomeChangeHandler): void {
        this.handlers.push(handler);
    }

    /** Runs every registered handler, in registration order, in `transaction`. */
    public async run(householdId: EntityId, change: IncomeChange, transaction: DatabaseTransactions): Promise<void> {
        for (const handler of this.handlers) {
            await handler(householdId, change, transaction);
        }
    }
}
