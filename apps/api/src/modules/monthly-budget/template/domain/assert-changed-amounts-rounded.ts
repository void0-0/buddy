import { ROUNDING_DIRECTIONS } from "@buddy/budget-core";
import type { AmountRounding, TemplateLine, TemplateLineAmounts } from "@buddy/contracts";

import { assertAmountRounded } from "../../shared/domain/assert-amount-rounded";

/**
 * Throws `AMOUNT_NOT_ROUNDED` (422, rounded up) for the first share or contribution of a template update whose amount
 * changes and is not a multiple of the step of `rounding`. An amount left as stored is accepted even when it does not
 * conform (an archived household unarchived after a rounding change keeps its old amounts, which its validation
 * reports), so it never blocks the other edits. A share is matched by participant, a contribution by paycheck
 * occurrence; one the stored line does not have counts as stored at 0.
 */
export function assertChangedAmountsRounded(
    updates: readonly TemplateLineAmounts[],
    stored: readonly TemplateLine[],
    rounding: AmountRounding
): void {
    for (const update of updates) {
        const line = stored.find((candidate) => candidate.id === update.id);
        for (const share of update.shares) {
            const storedCents =
                line?.shares.find((candidate) => candidate.participantId === share.participantId)?.amountCents ?? 0;
            if (share.amountCents !== storedCents) {
                assertAmountRounded(share.amountCents, rounding, ROUNDING_DIRECTIONS.share);
            }
        }
        for (const contribution of update.contributions) {
            const storedCents =
                line?.contributions.find(
                    (candidate) =>
                        candidate.incomeId === contribution.incomeId &&
                        candidate.occurrenceIndex === contribution.occurrenceIndex
                )?.amountCents ?? 0;
            if (contribution.amountCents !== storedCents) {
                assertAmountRounded(contribution.amountCents, rounding, ROUNDING_DIRECTIONS.contribution);
            }
        }
    }
}
