import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import { translocoTesting } from "../../../testing/transloco-testing";
import { LanguageService } from "../i18n/language.service";
import { AmountInputComponent, ROUNDED_NOTE_DURATION_MS } from "./amount-input.component";
import { formatAmountForInput } from "./amount-text";
import { focusNextField } from "./focus-next-field";

describe("the amount input", () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [translocoTesting()], providers: [provideFakeApi(createFakeApi())] });
    });

    async function render(inputs: Record<string, unknown> = {}): Promise<ComponentFixture<AmountInputComponent>> {
        const fixture = TestBed.createComponent(AmountInputComponent);
        fixture.componentRef.setInput("label", "Amount");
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
        input.dispatchEvent(new InputEvent("input", { data: text, inputType: "insertFromPaste" }));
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

        await type(fixture, "12.5");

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
            fixture.componentRef.setInput("label", "Amount");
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

    it("shows the effective step while focused, and nothing for amounts to the cent", async () => {
        expect.hasAssertions();

        const fixture = await render({ rounding: "evenDollar" });

        expect(hint(fixture, "amount-step")).toBeUndefined();

        field(fixture).dispatchEvent(new Event("focus"));
        await fixture.whenStable();

        expect(hint(fixture, "amount-step")).toBe("Multiple of $2.00");

        fixture.componentRef.setInput("rounding", "exact");
        await fixture.whenStable();

        expect(hint(fixture, "amount-step")).toBeUndefined();
    });

    it("refuses an amount out of range, and Escape puts the amount back", async () => {
        expect.hasAssertions();

        const fixture = await render({ value: 500 });
        await type(fixture, "1000000000.01");

        expect(hint(fixture, "amount-invalid")).toBe("Type an amount, like 12.50.");
        expect(fixture.componentInstance.value()).toBe(500);

        await type(fixture, "7", "Escape");

        expect(field(fixture).value).toBe("5.00");
        expect(hint(fixture, "amount-invalid")).toBeUndefined();
    });

    it("reads an emptied input as 0, whatever the amount was", async () => {
        expect.hasAssertions();

        const fixture = await render({ value: 500 });
        const committed = vi.fn<(cents: number) => void>();
        fixture.componentInstance.committed.subscribe(committed);
        await type(fixture, "");

        expect(fixture.componentInstance.value()).toBe(0);
        expect(committed).toHaveBeenCalledExactlyOnceWith(0);
        expect(field(fixture).value).toBe("");
    });

    it("shows 0 as an empty input, with the localized zero as placeholder", async () => {
        expect.hasAssertions();

        const fixture = await render({ value: 0 });

        expect(field(fixture).value).toBe("");
        expect(field(fixture).placeholder).toBe("0.00");

        TestBed.inject(LanguageService).setLanguage("fr");
        await fixture.whenStable();

        expect(field(fixture).placeholder).toBe("0,00");
    });

    it("shows a floating label, never required, and an accessible name that contains it", async () => {
        expect.hasAssertions();

        const fixture = await render({ ariaLabel: "Amount of Rent", inputId: "rent-amount" });
        const label = required(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLLabelElement>("label"),
            "floating label"
        );

        expect(label.textContent.trim()).toBe("Amount");
        expect(label.htmlFor).toBe("rent-amount");
        expect(label.dataset["required"]).toBeUndefined();
        expect(field(fixture).getAttribute("aria-label")).toBe("Amount of Rent");
        expect(field(fixture).getAttribute("aria-required")).toBeNull();
    });

    it("lets no letter in, as typed or pasted", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const input = field(fixture);
        input.value = "12a";
        input.dispatchEvent(new InputEvent("input", { data: "a", inputType: "insertText" }));
        await fixture.whenStable();

        expect(input.value).toBe("12");

        await type(fixture, "abc4.5x");

        expect(fixture.componentInstance.value()).toBe(450);
        expect(input.value).toBe("4.50");
    });

    it("refuses a minus sign", async () => {
        expect.hasAssertions();

        const fixture = await render();
        await type(fixture, "-25");

        expect(fixture.componentInstance.value()).toBe(2500);
    });

    it("groups thousands with the separators of the language, as the formatted amount does", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const input = field(fixture);
        input.value = "1234.5";
        input.dispatchEvent(new InputEvent("input", { data: "5", inputType: "insertText" }));
        await fixture.whenStable();

        expect(input.value).toBe("1,234.5");

        TestBed.inject(LanguageService).setLanguage("fr");
        await fixture.whenStable();
        input.value = "";
        input.dispatchEvent(new InputEvent("input", { inputType: "deleteContentBackward" }));
        input.value = "1234,5";
        input.dispatchEvent(new InputEvent("input", { data: "5", inputType: "insertText" }));
        await fixture.whenStable();

        expect(input.value).toBe(formatAmountForInput(123_450, "fr").slice(0, -1));

        input.dispatchEvent(new Event("blur"));
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe(123_450);
        expect(input.value).toBe(formatAmountForInput(123_450, "fr"));
    });

    it("keeps an amount set from outside in step with the mask", async () => {
        expect.hasAssertions();

        const fixture = await render({ value: 123_450 });
        fixture.componentRef.setInput("value", 987_654);
        await fixture.whenStable();

        expect(field(fixture).value).toBe("9,876.54");

        fixture.componentRef.setInput("value", 0);
        await fixture.whenStable();

        expect(field(fixture).value).toBe("");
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
