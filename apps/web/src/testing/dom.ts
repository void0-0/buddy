/** The element (or value) a spec expects to exist; fails the spec with a clear message when it does not. */
export function required<T>(value: T | null | undefined, what: string): T {
    if (value === null || value === undefined) {
        throw new Error(`Missing ${what}`);
    }
    return value;
}
