import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import type { IncomeSchedule } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Clock } from "../../core/time/clock.service";
import { ScheduleEditorComponent } from "./schedule-editor.component";

describe("the schedule editor", () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideFakeApi(createFakeApi()),
                {
                    provide: Clock,
                    useValue: { currentMonth: () => "2026-01", today: () => TZDate.tz("America/Toronto", 2026, 0, 10) }
                }
            ]
        });
    });

    async function render(value: IncomeSchedule): Promise<ComponentFixture<ScheduleEditorComponent>> {
        const fixture = TestBed.createComponent(ScheduleEditorComponent);
        fixture.componentRef.setInput("value", value);
        await fixture.whenStable();
        return fixture;
    }

    function preview(fixture: ComponentFixture<ScheduleEditorComponent>): string {
        return (
            (fixture.nativeElement as HTMLElement)
                .querySelector('[data-testid="schedule-preview"]')
                ?.textContent.replaceAll(/\s+/gu, " ")
                .trim() ?? ""
        );
    }

    it.each([
        [{ kind: "first" }, "This month: 1 Jan"],
        [{ kind: "middle" }, "This month: 15 Jan"],
        [{ kind: "last" }, "This month: 31 Jan"],
        [{ day: 31, kind: "day" }, "This month: 31 Jan"],
        [{ kind: "nthWeekday", n: 2, weekday: "thursday" }, "This month: 8 Jan"],
        [{ kind: "lastWeekday", weekday: "friday" }, "This month: 30 Jan"],
        [{ anchorDate: "2025-12-26", kind: "biweekly" }, "This month: 9 Jan · 23 Jan"]
    ] as const)("previews the paychecks of the month for %j", async (schedule, expected) => {
        expect.hasAssertions();
        expect(preview(await render(schedule))).toBe(expected);
    });

    it("emits a biweekly schedule once its anchor date is valid", async () => {
        expect.hasAssertions();

        const fixture = await render({ anchorDate: "2025-12-26", kind: "biweekly" });
        const changed = vi.fn<(schedule: IncomeSchedule) => void>();
        fixture.componentInstance.changed.subscribe(changed);
        const anchor = required(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="date"]'),
            "anchor input"
        );
        anchor.value = "2026-01-02";
        anchor.dispatchEvent(new Event("change"));

        expect(changed).toHaveBeenCalledExactlyOnceWith({ anchorDate: "2026-01-02", kind: "biweekly" });
    });

    it("gives every part a required floating label, the anchor date's label always up", async () => {
        expect.hasAssertions();

        const fixture = await render({ anchorDate: "2025-12-26", kind: "biweekly" });
        const host = fixture.nativeElement as HTMLElement;
        const labels = [...host.querySelectorAll<HTMLLabelElement>("label")];

        expect(labels.map((label) => label.textContent.trim())).toStrictEqual(["Paid", "Date of one paycheck"]);
        expect(labels.every((label) => label.dataset["required"] === "true")).toBe(true);
        expect(host.querySelector('input[type="date"]')?.getAttribute("aria-required")).toBe("true");
        expect(
            host.querySelector<HTMLElement>('[data-floating-field]:has(input[type="date"])')?.dataset["floated"]
        ).toBe("true");
    });
});
