import { inject, Service, signal } from "@angular/core";

import { BrowserStorage } from "../../core/storage/browser-storage.service";

/** `localStorage` key prefix of the last account chosen for a new expense, per household. */
export const LAST_USED_ACCOUNT_STORAGE_KEY = "buddy.monthlyBudget.lastAccount";

/**
 * Remembers, per household and browser, the account of the last expense added or moved: the next one starts with it.
 * The choice is a signal (every quick-add row follows it at once) persisted through `BrowserStorage` (never throws).
 */
@Service()
export class LastUsedAccount {
    private readonly storage = inject(BrowserStorage);
    private readonly remembered = signal<ReadonlyMap<string, string | null>>(new Map());

    /** The last account used in a household (reactive), or `null`. */
    public read(householdId: string): string | null {
        const known = this.remembered().get(householdId);
        return known === undefined ? this.storage.read(this.key(householdId)) : known;
    }

    public remember(householdId: string, accountId: string): void {
        this.storage.write(this.key(householdId), accountId);
        this.remembered.update((remembered) => new Map(remembered).set(householdId, accountId));
    }

    private key(householdId: string): string {
        return `${LAST_USED_ACCOUNT_STORAGE_KEY}.${householdId}`;
    }
}
