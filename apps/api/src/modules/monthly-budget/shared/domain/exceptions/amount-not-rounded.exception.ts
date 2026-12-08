import { roundingStep, suggest } from "@buddy/budget-core";
import { DomainErrorCode } from "@buddy/contracts";
import type { AmountNotRoundedResponse, AmountRounding, RoundingDirection } from "@buddy/contracts";

import { RuleViolationDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/**
 * An income or expense amount is not a multiple of the monthly budget's effective rounding step. The body carries the
 * closest conforming amount in the amount's direction (`floor` for an income, `ceil` for an expense), so the web app
 * can propose it.
 */
export class AmountNotRoundedException extends RuleViolationDomainException {
    public readonly suggestedCents: number;

    constructor(
        public readonly amountCents: number,
        public readonly rounding: AmountRounding,
        public readonly direction: RoundingDirection
    ) {
        super(
            DomainErrorCode.AMOUNT_NOT_ROUNDED,
            `The amount ${String(amountCents)} is not a multiple of ${String(roundingStep(rounding))} cents (${rounding})`
        );
        this.suggestedCents = suggest(amountCents, rounding, direction);
    }

    public override toResponse(): AmountNotRoundedResponse {
        return {
            amountCents: this.amountCents,
            code: DomainErrorCode.AMOUNT_NOT_ROUNDED,
            direction: this.direction,
            message: this.message,
            rounding: this.rounding,
            suggestedCents: this.suggestedCents
        };
    }
}
