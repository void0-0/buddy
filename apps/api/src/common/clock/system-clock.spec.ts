import { TZDate } from "@date-fns/tz";
import { getDate, getHours } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SystemClock } from "./system-clock";

describe("SystemClock", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        // 2026-03-01 at 02:30 UTC is still February 28 in Toronto (UTC-5).
        vi.setSystemTime(new TZDate(2026, 2, 1, 2, 30, "UTC"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("returns the current instant in the configured time zone", () => {
        expect.hasAssertions();

        const now = new SystemClock({ TZ: "America/Toronto" }).now();

        expect(now.timeZone).toBe("America/Toronto");
        expect(now.getTime()).toBe(new TZDate(2026, 2, 1, 2, 30, "UTC").getTime());
        expect(getDate(now)).toBe(28);
        expect(getHours(now)).toBe(21);
    });

    it("returns midnight of the local day", () => {
        expect.hasAssertions();

        const today = new SystemClock({ TZ: "America/Toronto" }).today();

        expect(today.timeZone).toBe("America/Toronto");
        expect(today.getTime()).toBe(new TZDate(2026, 1, 28, "America/Toronto").getTime());
    });

    it("follows the configured time zone", () => {
        expect.hasAssertions();
        expect(getDate(new SystemClock({ TZ: "Europe/Paris" }).today())).toBe(1);
    });
});
