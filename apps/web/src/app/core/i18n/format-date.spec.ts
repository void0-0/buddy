import { TZDate } from "@date-fns/tz";
import { describe, expect, it } from "vitest";

import { formatDate } from "./format-date";

const TORONTO = "America/Toronto";

describe("formatDate", () => {
    it("formats a calendar day in English and in French", () => {
        expect.hasAssertions();
        expect(formatDate("2026-03-15", "PP", "en", TORONTO)).toBe("Mar 15, 2026");
        expect(formatDate("2026-03-15", "PP", "fr", TORONTO)).toBe("15 mars 2026");
        expect(formatDate("2026-03-15", "EEEE d MMMM", "fr", TORONTO)).toBe("dimanche 15 mars");
    });

    it("never moves a calendar month or day to another zone", () => {
        expect.hasAssertions();

        // Specs run with TZ=Europe/Paris (vitest-base.config.ts), ahead of the Toronto instance zone.
        expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(-60);
        expect(formatDate("2026-03", "MMMM yyyy", "fr", TORONTO)).toBe("mars 2026");
        expect(formatDate("2026-03", "MMMM yyyy", "en", "Pacific/Honolulu")).toBe("March 2026");
        expect(formatDate("2026-03-01", "PP", "en", "Pacific/Honolulu")).toBe("Mar 1, 2026");
    });

    it("reads a date-time without offset in the instance time zone", () => {
        expect.hasAssertions();
        expect(formatDate("2026-03-01T00:30:00", "yyyy-MM-dd HH:mm", "en", TORONTO)).toBe("2026-03-01 00:30");
    });

    it("shows an instant in the instance time zone", () => {
        expect.hasAssertions();

        // 03:30 UTC on March 1st is still February 28 in Toronto.
        const instant = "2026-03-01T03:30:00.000Z";

        expect(formatDate(instant, "yyyy-MM-dd HH:mm", "en", TORONTO)).toBe("2026-02-28 22:30");
        expect(formatDate(instant, "yyyy-MM-dd", "en", "Europe/Paris")).toBe("2026-03-01");
        expect(formatDate(new TZDate(2026, 0, 5, 12, 0, TORONTO), "PP", "en", TORONTO)).toBe("Jan 5, 2026");
        expect(formatDate(new TZDate(2026, 2, 1, 3, 30, "UTC").getTime(), "yyyy-MM-dd", "en", TORONTO)).toBe(
            "2026-02-28"
        );
    });

    it("returns an empty string for a missing or invalid value", () => {
        expect.hasAssertions();
        expect(formatDate(null, "PP", "en", TORONTO)).toBe("");
        expect(formatDate(undefined, "PP", "en", TORONTO)).toBe("");
        expect(formatDate("not-a-date", "PP", "en", TORONTO)).toBe("");
    });
});
