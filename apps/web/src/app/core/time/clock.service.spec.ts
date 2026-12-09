import { TestBed } from "@angular/core/testing";
import { TZDate } from "@date-fns/tz";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import { Clock } from "./clock.service";

describe("the clock", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        // 23:59:30 on December 31, 2026 in Toronto (the default instance zone), whatever the process zone.
        vi.setSystemTime(TZDate.tz("America/Toronto", 2026, 11, 31, 23, 59, 30));
        TestBed.configureTestingModule({ providers: [provideFakeApi(createFakeApi())] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("gives today and the months in the instance time zone", () => {
        expect.hasAssertions();

        const clock = TestBed.inject(Clock);
        TestBed.tick();

        expect(clock.currentMonth()).toBe("2026-12");
        expect(clock.nextMonth()).toBe("2027-01");
    });

    it("moves to the next day at midnight in the instance time zone", async () => {
        expect.hasAssertions();

        const clock = TestBed.inject(Clock);
        TestBed.tick();
        await vi.advanceTimersByTimeAsync(31_000);

        expect(clock.currentMonth()).toBe("2027-01");
        expect(clock.nextMonth()).toBe("2027-02");
    });
});
