import { isDefined } from "@recursyve/nice-ts-utils";

/** What changes between the stored amount rows of a template line and the wanted ones. */
export interface AmountRowChanges<Wanted> {
    /** Wanted rows without a stored one: to create. */
    readonly created: Wanted[];
    /** Stored rows no longer wanted: to soft-delete. */
    readonly removedIds: string[];
    /** Stored rows whose amount changes: to update in place. */
    readonly updated: { amountCents: number; id: string }[];
}

/**
 * Matches stored share or contribution rows with the wanted ones by `key` (participant, or income and paycheck
 * occurrence), so a line update only writes what changed.
 */
export function diffAmountRows<Row extends { amountCents: number; id: string }, Wanted extends { amountCents: number }>(
    stored: readonly Row[],
    wanted: readonly Wanted[],
    key: (row: Row | Wanted) => string
): AmountRowChanges<Wanted> {
    const storedByKey = new Map(stored.map((row) => [key(row), row]));
    const wantedKeys = new Set(wanted.map((row) => key(row)));
    const created: Wanted[] = [];
    const updated: { amountCents: number; id: string }[] = [];
    for (const row of wanted) {
        const existing = storedByKey.get(key(row));
        if (!isDefined(existing)) {
            created.push(row);
        } else if (existing.amountCents !== row.amountCents) {
            updated.push({ amountCents: row.amountCents, id: existing.id });
        }
    }
    return {
        created,
        removedIds: stored.filter((row) => !wantedKeys.has(key(row))).map((row) => row.id),
        updated
    };
}
