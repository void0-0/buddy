import { ROUNDING_DIRECTIONS } from "@buddy/budget-core";
import { householdModuleSettingScope, MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import type { AmountRounding, EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { EffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { assertAmountRounded } from "../../domain/assert-amount-rounded";

/** The kinds of amounts the monthly budget resources carry, each with its rounding direction. */
export type MonthlyBudgetAmountKind = "expense" | "income";

/**
 * Applies a household's effective monthly budget `amountRounding` (`household:<id>:module:monthly-budget`, then
 * `household:<id>`, then `app`, then the code default) to the amounts written by its resources. The API never rounds
 * an amount: it accepts it or refuses it; the web app rounds what is typed, and a change of the setting rewrites the
 * existing amounts (`MonthlyBudgetRoundingRewriter`).
 */
@Injectable()
export class MonthlyBudgetRoundingService {
    constructor(private readonly effectiveSettingsReader: EffectiveSettingsReader) {}

    /**
     * Throws `AMOUNT_NOT_ROUNDED` (422) when the amount is not a multiple of the household's effective rounding step,
     * with the correction rounded down for an income and up for an expense. The settings layers are read `FOR SHARE`
     * in the write transaction, so a concurrent change of the rounding (which locks its layer `FOR UPDATE` and rewrites
     * the amounts) runs entirely before or after the write: no amount is written with a rule being replaced.
     */
    public async assertRounded(
        householdId: EntityId,
        amountCents: number,
        kind: MonthlyBudgetAmountKind,
        transaction: DatabaseTransactions
    ): Promise<void> {
        const rounding = await this.effectiveRounding(householdId, { lock: RowLock.Share, transaction });
        assertAmountRounded(amountCents, rounding, ROUNDING_DIRECTIONS[kind]);
    }

    /**
     * The household's effective monthly budget `amountRounding`, which the template validation and auto-balance apply.
     * `options` reads the settings layers in a transaction, under a lock.
     */
    public async effectiveRounding(
        householdId: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<AmountRounding> {
        const { amountRounding } = await this.effectiveSettingsReader.effective(
            householdModuleSettingScope(householdId, MONTHLY_BUDGET_MODULE_ID),
            options
        );
        return amountRounding;
    }
}
