import { ROUNDING_DIRECTIONS } from "@buddy/budget-core";
import { MONTHLY_BUDGET_MODULE_ID, moduleSettingScope } from "@buddy/contracts";
import type { AmountRounding } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import { EffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader";
import { assertAmountRounded } from "../../domain/assert-amount-rounded";

/** The kinds of amounts the monthly budget resources carry, each with its rounding direction. */
export type MonthlyBudgetAmountKind = "expense" | "income";

/**
 * Applies the monthly budget's effective `amountRounding` (`module:monthly-budget`, then `app`, then the code
 * default) to the amounts written by its resources.
 */
@Injectable()
export class MonthlyBudgetRoundingService {
    constructor(private readonly effectiveSettingsReader: EffectiveSettingsReader) {}

    /**
     * Throws `AMOUNT_NOT_ROUNDED` (422) when the amount is not a multiple of the effective rounding step, with the
     * correction rounded down for an income and up for an expense.
     */
    public async assertRounded(amountCents: number, kind: MonthlyBudgetAmountKind): Promise<void> {
        // Read outside the write transaction on purpose: a rounding change committed concurrently may let one write
        // through with the previous rule. That is accepted: changing the rounding never rewrites existing data, and
        // amounts that no longer conform surface as `AMOUNT_NOT_ROUNDED` template validation errors.
        assertAmountRounded(amountCents, await this.effectiveRounding(), ROUNDING_DIRECTIONS[kind]);
    }

    /** The monthly budget's effective `amountRounding`, which the template validation and auto-balance apply. */
    public async effectiveRounding(): Promise<AmountRounding> {
        const { amountRounding } = await this.effectiveSettingsReader.effective(
            moduleSettingScope(MONTHLY_BUDGET_MODULE_ID)
        );
        return amountRounding;
    }
}
