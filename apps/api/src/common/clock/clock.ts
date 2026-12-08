import type { TZDate } from "@date-fns/tz";

/**
 * The only source of the current time. Services inject this port instead of reading the system clock, so tests can
 * pin the date. Every date it returns is a `TZDate` in the configured `TZ`.
 */
export abstract class Clock {
    /** The current instant, in the configured time zone. */
    public abstract now(): TZDate;

    /** Midnight of the current day, in the configured time zone. */
    public abstract today(): TZDate;
}
