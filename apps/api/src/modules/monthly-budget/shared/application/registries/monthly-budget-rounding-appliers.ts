import type { MonthlyBudgetRounding } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";

/**
 * Writes the part of a household's rounding rewrite its domain owns (the incomes their amounts, the template its
 * shares and contributions...), inside the transaction saving the rounding change, and publishes its changes.
 */
export type MonthlyBudgetRoundingApplier = (
    householdId: EntityId,
    rounding: MonthlyBudgetRounding,
    transaction: DatabaseTransactions
) => Promise<void>;

/**
 * Registry of the writers of a rounding rewrite (`@buddy/budget-core` `roundMonthlyBudget`). Each monthly budget
 * domain registers its applier at startup (`onModuleInit`); the `MonthlyBudgetRoundingRewriter` runs them all, so no
 * domain imports another's internals.
 */
@Injectable()
export class MonthlyBudgetRoundingAppliers {
    private readonly appliers: MonthlyBudgetRoundingApplier[] = [];

    /** Runs every registered applier, in registration order, in `transaction`. */
    public async apply(
        householdId: EntityId,
        rounding: MonthlyBudgetRounding,
        transaction: DatabaseTransactions
    ): Promise<void> {
        for (const applier of this.appliers) {
            await applier(householdId, rounding, transaction);
        }
    }

    public register(applier: MonthlyBudgetRoundingApplier): void {
        this.appliers.push(applier);
    }
}
