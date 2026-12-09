import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import { translocoTesting } from "../../../testing/transloco-testing";
import { AmountInputComponent, ROUNDED_NOTE_DURATION_MS } from "./amount-input.component";
import { focusNextField } from "./focus-next-field";

describe("the amount input", () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [translocoTesting()], providers: [provideFakeApi(createFakeApi())] });
    });

    async function render(inputs: Record<string, unknown> = {}): Promise<ComponentFixture<AmountInputComponent>> {
        const fixture = TestBed.createComponent(AmountInputComponent);
        for (const [name, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(name, value);
        }
        await fixture.whenStable();
        return fixture;
    }

    function field(fixture: ComponentFixture<AmountInputComponent>): HTMLInputElement {
        const input = (fixture.nativeElement as HTMLElement).querySelector("input");
        if (input === null) {
            throw new Error("No input");
        }
        return input;
    }

    async function type(fixture: ComponentFixture<AmountInputComponent>, text: string, end = "blur"): Promise<void> {
        const input = field(fixture);
        input.value = text;
        input.dispatchEvent(new Event("input"));
        if (end === "blur") {
            input.dispatchEvent(new Event("blur"));
        } else {
            input.dispatchEvent(new KeyboardEvent("keydown", { key: end }));
        }
        await fixture.whenStable();
    }

    function hint(fixture: ComponentFixture<AmountInputComponent>, testId: string): string | undefined {
        return (fixture.nativeElement as HTMLElement)
            .querySelector(`[data-testid="${testId}"]`)
            ?.textContent.replaceAll(/\s+/gu, " ")
            .trim();
    }

    it("shows the amount in the active language and commits what is typed, in cents", async () => {
        expect.hasAssertions();

        const fixture = await render({ value: 123_450 });
        const committed = vi.fn<(cents: number) => void>();
        fixture.componentInstance.committed.subscribe(committed);

        expect(field(fixture).value).toBe("1,234.50");

        await type(fixture, "12,5");

        expect(committed).toHaveBeenCalledExactlyOnceWith(1250);
        expect(fixture.componentInstance.value()).toBe(1250);
        expect(field(fixture).value).toBe("12.50");
    });

    it("rounds a committed income down, with a note", async () => {
        expect.hasAssertions();

        const fixture = await render({ kind: "income", rounding: "dollar" });
        const committed = vi.fn<(cents: number) => void>();
        fixture.componentInstance.committed.subscribe(committed);
        await type(fixture, "17.55");

        expect(committed).toHaveBeenCalledExactlyOnceWith(1700);
        expect(fixture.componentInstance.value()).toBe(1700);
        expect(field(fixture).value).toBe("17.00");
        expect(hint(fixture, "amount-rounded")).toBe("Rounded from $17.55 to $17.00");
    });

    it("rounds a committed expense, share or contribution up", async () => {
        expect.hasAssertions();

        for (const kind of ["expense", "share", "contribution"]) {
            const fixture = await render({ kind, rounding: "dollar" });
            await type(fixture, "17.55", "Enter");

            expect(fixture.componentInstance.value()).toBe(1800);
            expect(hint(fixture, "amount-rounded")).toBe("Rounded from $17.55 to $18.00");
        }
    });

    it("keeps a conforming amount as typed, without a note", async () => {
        expect.hasAssertions();

        const fixture = await render({ kind: "expense", rounding: "multipleOf5" });
        await type(fixture, "1,235");

        expect(fixture.componentInstance.value()).toBe(123_500);
        expect(hint(fixture, "amount-rounded")).toBeUndefined();
    });

    describe("the rounded note", () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        /** Renders an expense input to the dollar and commits `text`, under fake timers. */
        function commitUnderFakeTimers(text: string): ComponentFixture<AmountInputComponent> {
            const fixture = TestBed.createComponent(AmountInputComponent);
            fixture.componentRef.setInput("kind", "expense");
            fixture.componentRef.setInput("rounding", "dollar");
            fixture.detectChanges();
            const input = field(fixture);
            input.value = text;
            input.dispatchEvent(new Event("input"));
            input.dispatchEvent(new Event("blur"));
            fixture.detectChanges();
            return fixture;
        }

        it("goes away after a few seconds", () => {
            expect.hasAssertions();

            const fixture = commitUnderFakeTimers("10.01");

            expect(hint(fixture, "amount-rounded")).toBe("Rounded from $10.01 to $11.00");

            vi.advanceTimersByTime(ROUNDED_NOTE_DURATION_MS - 1);
            fixture.detectChanges();

            expect(hint(fixture, "amount-rounded")).toBe("Rounded from $10.01 to $11.00");

            vi.advanceTimersByTime(1);
            fixture.detectChanges();

            expect(hint(fixture, "amount-rounded")).toBeUndefined();
        });

        it("goes away as soon as the user types again", () => {
            expect.hasAssertions();

            const fixture = commitUnderFakeTimers("3.5");

            expect(hint(fixture, "amount-rounded")).toBe("Rounded from $3.50 to $4.00");

            field(fixture).dispatchEvent(new Event("input"));
            fixture.detectChanges();

            expect(hint(fixture, "amount-rounded")).toBeUndefined();
        });

        it("leaves no timer behind once the input is destroyed", () => {
            expect.hasAssertions();

            const fixture = commitUnderFakeTimers("2.5");

            expect(vi.getTimerCount()).toBeGreaterThan(0);

            fixture.destroy();

            expect(vi.getTimerCount()).toBe(0);
        });
    });

    it("shows the effective step, and nothing for amounts to the cent", async () => {
        expect.hasAssertions();

        const fixture = await render({ rounding: "evenDollar" });

        expect(hint(fixture, "amount-step")).toBe("Multiple of $2.00");

        fixture.componentRef.setInput("rounding", "exact");
        await fixture.whenStable();

        expect(hint(fixture, "amount-step")).toBeUndefined();
    });

    it("refuses text that is not an amount, and Escape puts the amount back", async () => {
        expect.hasAssertions();

        const fixture = await render({ value: 500 });
        await type(fixture, "five");

        expect(hint(fixture, "amount-invalid")).toBe("Type an amount, like 12.50.");
        expect(fixture.componentInstance.value()).toBe(500);

        await type(fixture, "7", "Escape");

        expect(field(fixture).value).toBe("5.00");
        expect(hint(fixture, "amount-invalid")).toBeUndefined();
    });

    it("reads an emptied input as configured", async () => {
        expect.hasAssertions();

        const zero = await render({ empty: "zero", value: 500 });
        await type(zero, "");

        expect(zero.componentInstance.value()).toBe(0);

        const revert = await render({ empty: "revert", value: 500 });
        await type(revert, "");

        expect(revert.componentInstance.value()).toBe(500);
        expect(field(revert).value).toBe("5.00");
    });
});

describe("the Enter key", () => {
    it("moves to the next visible field", () => {
        expect.hasAssertions();

        document.body.innerHTML = `<input data-buddy-field id="a" /><input data-buddy-field id="b" disabled /><input data-buddy-field id="c" />`;
        for (const element of document.querySelectorAll<HTMLElement>("[data-buddy-field]")) {
            vi.spyOn(element, "getClientRects").mockReturnValue([new DOMRect()] as unknown as DOMRectList);
        }
        focusNextField(required(document.querySelector<HTMLElement>("#a"), "first field"));

        expect(document.activeElement?.id).toBe("c");
    });
});
