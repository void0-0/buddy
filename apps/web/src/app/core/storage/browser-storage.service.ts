import { DOCUMENT, inject, Service } from "@angular/core";

/**
 * `localStorage` access that never throws: storage can be missing or refused (private browsing, blocked site data),
 * so a read falls back to `null` and a write is dropped. Only per-browser preferences go here.
 */
@Service()
export class BrowserStorage {
    private readonly window = inject(DOCUMENT).defaultView;

    public read(key: string): string | null {
        try {
            return this.window?.localStorage.getItem(key) ?? null;
        } catch {
            return null;
        }
    }

    public remove(key: string): void {
        try {
            this.window?.localStorage.removeItem(key);
        } catch {
            // Storage is unavailable: there is nothing to remove.
        }
    }

    public write(key: string, value: string): void {
        try {
            this.window?.localStorage.setItem(key, value);
        } catch {
            // Storage is unavailable or full: the preference only lasts for this session.
        }
    }
}
