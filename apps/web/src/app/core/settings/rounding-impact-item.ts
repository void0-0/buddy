import type { RoundingImpactItem } from "@buddy/contracts";

/** The Transloco key and parameters that name what a rounding impact item is about. */
export interface ImpactItemLabel {
    readonly key: string;
    readonly params: Readonly<Record<string, number | string>>;
}

/** Names the amount a rounding impact item is about: an income, an expense, a share or a contribution. */
export function impactItemLabel(item: RoundingImpactItem): ImpactItemLabel {
    const expense = item.expenseName ?? "";
    const income = item.incomeName ?? "";
    const participant = item.participantName ?? "";
    switch (item.target.kind) {
        case "contribution": {
            return {
                key: "rounding.impact.items.contribution",
                params: { expense, income, participant, paycheck: item.target.occurrenceIndex + 1 }
            };
        }
        case "fixedExpense":
        case "variableExpense": {
            return { key: "rounding.impact.items.expense", params: { expense } };
        }
        case "income": {
            return { key: "rounding.impact.items.income", params: { income, participant } };
        }
        case "share": {
            return { key: "rounding.impact.items.share", params: { expense, participant } };
        }
    }
}
