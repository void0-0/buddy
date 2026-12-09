import { roundMonthlyBudget } from "@buddy/budget-core";
import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import type { AmountRounding, EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";

import { EffectiveSettingsChangeHooks } from "../../../../../common/settings/effective-settings-change-hooks";
import type { EffectiveSettingsChange } from "../../../../../common/settings/effective-settings-change-hooks";
import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { TemplateWriteLock } from "../../../shared/application/ports/template-write-lock";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";

/**
 * Rounds a household's monthly budget when its effective `amountRounding` changes (registered with
 * {@link EffectiveSettingsChangeHooks}), in the transaction saving the setting: the template is locked first, the
 * state read in the transaction, rewritten with `@buddy/budget-core` `roundMonthlyBudget` (incomes down, expenses up,
 * shares and contributions spread again), and each domain writes its part through the
 * {@link MonthlyBudgetRoundingAppliers}. Generated budget months are snapshots: never touched. The other writers of
 * amounts wait meanwhile, since they read the settings layers `FOR SHARE` and the setting change holds its layer
 * `FOR UPDATE`.
 */
@Injectable()
export class MonthlyBudgetRoundingRewriter implements OnModuleInit {
    constructor(
        private readonly effectiveSettingsChangeHooks: EffectiveSettingsChangeHooks,
        private readonly templateWriteLock: TemplateWriteLock,
        private readonly stateReader: MonthlyBudgetStateReader,
        private readonly roundingAppliers: MonthlyBudgetRoundingAppliers
    ) {}

    public onModuleInit(): void {
        this.effectiveSettingsChangeHooks.register(MONTHLY_BUDGET_MODULE_ID, async (change, transaction) =>
            this.onSettingsChanged(change, transaction)
        );
    }

    /** Rounds the household's amounts to `rounding`. */
    public async rewrite(
        householdId: EntityId,
        rounding: AmountRounding,
        transaction: DatabaseTransactions
    ): Promise<void> {
        await this.templateWriteLock.lockForWrite(householdId, transaction);
        const state = await this.stateReader.read(householdId, { transaction });
        await this.roundingAppliers.apply(householdId, roundMonthlyBudget(state, rounding), transaction);
    }

    private async onSettingsChanged(change: EffectiveSettingsChange, transaction: DatabaseTransactions): Promise<void> {
        if (change.before.amountRounding === change.after.amountRounding) {
            return;
        }
        await this.rewrite(change.householdId, change.after.amountRounding, transaction);
    }
}
