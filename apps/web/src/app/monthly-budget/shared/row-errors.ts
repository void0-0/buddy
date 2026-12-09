import { signal } from "@angular/core";

/** Per-row messages (Transloco keys, or suggested amounts) of an inline-edited list, keyed by row id. */
export class RowMessages<T> {
    private readonly state = signal<ReadonlyMap<string, T>>(new Map());

    public readonly all = this.state.asReadonly();

    public clear(id: string): void {
        if (this.state().has(id)) {
            this.state.update((messages) => {
                const next = new Map(messages);
                next.delete(id);
                return next;
            });
        }
    }

    public get(id: string): T | null {
        return this.state().get(id) ?? null;
    }

    public set(id: string, message: T): void {
        this.state.update((messages) => new Map(messages).set(id, message));
    }
}
