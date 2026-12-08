import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../transactions/database-transactions";

/**
 * Refuses the deletion of an account a module still uses, by throwing a domain error (the monthly budget's expenses
 * answer `ACCOUNT_IN_USE`). It runs inside the deleting transaction, after the account row is locked `FOR UPDATE`, and
 * reads what it checks under lock.
 */
export type AccountDeletionCheck = (
    householdId: EntityId,
    accountId: EntityId,
    transaction: DatabaseTransactions
) => Promise<void>;

/**
 * Registry of what can prevent deleting an account. Each module referring to accounts registers a check at startup
 * (`onModuleInit`); the accounts module runs them all before the soft delete, without importing those modules.
 * Bound by the global `HouseholdResourcesModule`.
 */
@Injectable()
export class AccountDeletionChecks {
    private readonly checks: AccountDeletionCheck[] = [];

    /** Runs every registered check, in registration order, in `transaction`; the first refusal is thrown. */
    public async assertDeletable(
        householdId: EntityId,
        accountId: EntityId,
        transaction: DatabaseTransactions
    ): Promise<void> {
        for (const check of this.checks) {
            await check(householdId, accountId, transaction);
        }
    }

    public register(check: AccountDeletionCheck): void {
        this.checks.push(check);
    }
}
