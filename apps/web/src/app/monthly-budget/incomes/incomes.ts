import { plannedPaycheckCount } from "@buddy/budget-core";
import type { Income, Participant } from "@buddy/contracts";

/** The incomes of one participant, with what they bring in a normal month. */
export interface ParticipantIncomes {
    readonly incomes: readonly Income[];
    /** The planned monthly total: each income times its planned paychecks (two for a biweekly income). */
    readonly monthlyCents: number;
    readonly participant: Participant;
}

/** The incomes grouped by participant, in participant order; incomes by name within a participant. */
export function groupIncomesByParticipant(
    participants: readonly Participant[],
    incomes: readonly Income[]
): ParticipantIncomes[] {
    return participants
        .toSorted((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
        .map((participant) => {
            const own = incomes
                .filter((income) => income.participantId === participant.id)
                .toSorted((a, b) => a.name.localeCompare(b.name));
            return {
                incomes: own,
                monthlyCents: own.reduce((total, income) => total + monthlyIncomeCents(income), 0),
                participant
            };
        });
}

/** What an income brings in a normal month: one paycheck, or two for a biweekly income. */
export function monthlyIncomeCents(income: Pick<Income, "amountCents" | "schedule">): number {
    return income.amountCents * plannedPaycheckCount(income.schedule);
}
