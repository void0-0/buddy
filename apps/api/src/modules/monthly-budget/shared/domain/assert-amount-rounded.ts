import { isConforming } from "@buddy/budget-core";
import type { AmountRounding, RoundingDirection } from "@buddy/contracts";

import { AmountNotRoundedException } from "./exceptions/amount-not-rounded.exception";

/**
 * Throws {@link AmountNotRoundedException} when `amountCents` is not a multiple of the step of `rounding`, with the
 * correction suggested in `direction`.
 */
export function assertAmountRounded(amountCents: number, rounding: AmountRounding, direction: RoundingDirection): void {
    if (!isConforming(amountCents, rounding)) {
        throw new AmountNotRoundedException(amountCents, rounding, direction);
    }
}
