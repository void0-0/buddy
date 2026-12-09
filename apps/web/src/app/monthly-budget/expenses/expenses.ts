import type { DayOfMonthRule } from "@buddy/contracts";

/** The rank of the last day of the month: after every exact day. */
const LAST_DAY_RANK = 32;

/** A change of an expense, as both PATCH bodies accept it. */
export interface ExpenseChange {
    readonly accountId?: string;
    readonly amountCents?: number;
    readonly dueDay?: DayOfMonthRule | null;
    readonly name?: string;
}

/** What the expenses page edits, for both kinds (a fixed expense always has a due day). */
export interface ExpenseItem {
    readonly accountId: string;
    readonly amountCents: number;
    readonly dueDay: DayOfMonthRule | null;
    readonly householdId: string;
    readonly id: string;
    readonly name: string;
}

/** The order of the template: by due day (the last day after the others, no due date last), then by name. */
export function sortExpenses<T extends Pick<ExpenseItem, "dueDay" | "name">>(expenses: readonly T[]): T[] {
    return expenses.toSorted((a, b) => dueDayRank(a.dueDay) - dueDayRank(b.dueDay) || a.name.localeCompare(b.name));
}

/** Sort key of a due day: the day, the last day after every day, no due date last. */
function dueDayRank(dueDay: DayOfMonthRule | null): number {
    if (dueDay === null) {
        return Number.MAX_SAFE_INTEGER;
    }
    return dueDay.kind === "last" ? LAST_DAY_RANK : dueDay.day;
}
