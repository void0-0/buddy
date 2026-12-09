/**
 * Undoes a refused optimistic change on the current list: only the changed fields of that one row go back to their
 * previous values, so the other optimistic changes and the reloads that landed meanwhile stay. A row removed
 * meanwhile stays removed.
 */
export function revertChange<T extends { readonly id: string }>(
    items: readonly T[] | undefined,
    original: T,
    change: Partial<T>
): T[] {
    const restored: Partial<T> = {};
    for (const key of Object.keys(change) as (keyof T)[]) {
        restored[key] = original[key];
    }
    return (items ?? []).map((item) => (item.id === original.id ? { ...item, ...restored } : item));
}
