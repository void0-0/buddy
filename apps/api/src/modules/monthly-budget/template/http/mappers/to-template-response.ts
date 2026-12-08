import type { TemplateResponse } from "@buddy/contracts";

import type { TemplateSnapshot } from "../../domain/template-snapshot.domain";

export function toTemplateResponse(snapshot: TemplateSnapshot): TemplateResponse {
    return {
        householdId: snapshot.householdId,
        lines: snapshot.lines.map((line) => ({
            contributions: line.contributions.map(({ amountCents, incomeId, occurrenceIndex }) => ({
                amountCents,
                incomeId,
                occurrenceIndex
            })),
            expenseId: line.expenseId,
            expenseKind: line.expenseKind,
            id: line.id,
            shares: line.shares.map(({ amountCents, participantId }) => ({ amountCents, participantId }))
        })),
        validation: snapshot.validation,
        version: snapshot.version
    };
}
