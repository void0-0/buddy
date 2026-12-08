// The ES module declaration of `TZDate`: the one `@buddy/budget-core` (an ES module) takes. The CommonJS declaration
// the API otherwise compiles against declares its own symbol, so TypeScript would see two unrelated `TZDate` types.
import type { TZDate } from "@date-fns/tz" with { "resolution-mode": "import" };

/** The `TZDate` type the {@link Clock} returns. */
export type ClockDate = TZDate;

/**
 * The only source of the current time. Services inject this port instead of reading the system clock, so tests can
 * pin the date. Every date it returns is a `TZDate` in the configured `TZ`, typed as the ES module declaration so it
 * goes straight to the `@buddy/budget-core` calendar rules.
 */
export abstract class Clock {
    /** The current instant, in the configured time zone. */
    public abstract now(): TZDate;

    /** Midnight of the current day, in the configured time zone. */
    public abstract today(): TZDate;
}
