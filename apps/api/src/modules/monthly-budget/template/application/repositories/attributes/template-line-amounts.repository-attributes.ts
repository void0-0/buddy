import type { EntityId } from "@buddy/contracts";

/** The shares and contributions of a template line, each with the id of its new row. */
export interface TemplateLineAmountsRepositoryAttributes {
    contributions: { amountCents: number; id: EntityId; incomeId: EntityId; occurrenceIndex: number }[];
    shares: { amountCents: number; id: EntityId; participantId: EntityId }[];
}
