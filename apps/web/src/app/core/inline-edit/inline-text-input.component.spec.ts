import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { translocoTesting } from "../../../testing/transloco-testing";
import { InlineTextInputComponent } from "./inline-text-input.component";

describe("the inline text input", () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [translocoTesting()] });
    });

    async function render(inputs: Record<string, unknown>): Promise<ComponentFixture<InlineTextInputComponent>> {
        const fixture = TestBed.createComponent(InlineTextInputComponent);
        fixture.componentRef.setInput("label", "Name");
        fixture.componentRef.setInput("placeholder", "Ex: Rent");
        for (const [name, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(name, value);
        }
        await fixture.whenStable();
        return fixture;
    }

    function field(fixture: ComponentFixture<InlineTextInputComponent>): HTMLInputElement {
        return required((fixture.nativeElement as HTMLElement).querySelector("input"), "input");
    }

    function label(fixture: ComponentFixture<InlineTextInputComponent>): HTMLLabelElement {
        return required((fixture.nativeElement as HTMLElement).querySelector("label"), "label");
    }

    it("shows a required floating label", async () => {
        expect.hasAssertions();

        const fixture = await render({ inputId: "rent-name", value: "Rent" });

        expect(label(fixture).textContent.trim()).toBe("Name");
        expect(label(fixture).htmlFor).toBe("rent-name");
        expect(label(fixture).dataset["required"]).toBe("true");
        expect(field(fixture).getAttribute("aria-required")).toBe("true");
        expect(field(fixture).hasAttribute("required")).toBe(false);
    });

    it("shows an example placeholder and a precise accessible name", async () => {
        expect.hasAssertions();

        const fixture = await render({ ariaLabel: "Name of the rent", value: "Rent" });

        expect(field(fixture).placeholder).toBe("Ex: Rent");
        expect(field(fixture).getAttribute("aria-label")).toBe("Name of the rent");
    });

    it("has no asterisk when optional, and saves an emptied text as nothing", async () => {
        expect.hasAssertions();

        const fixture = await render({ optional: true, value: "Groceries" });
        const saved = vi.fn<(text: string | null) => void>();
        fixture.componentInstance.saved.subscribe(saved);

        expect(label(fixture).dataset["required"]).toBeUndefined();
        expect(field(fixture).getAttribute("aria-required")).toBeNull();

        field(fixture).value = "";
        field(fixture).dispatchEvent(new Event("input"));
        field(fixture).dispatchEvent(new Event("blur"));
        await fixture.whenStable();

        expect(saved).toHaveBeenCalledExactlyOnceWith(null);
    });

    it("refuses an emptied required text", async () => {
        expect.hasAssertions();

        const fixture = await render({ value: "Rent" });
        const saved = vi.fn<(text: string | null) => void>();
        fixture.componentInstance.saved.subscribe(saved);
        field(fixture).value = " ";
        field(fixture).dispatchEvent(new Event("input"));
        field(fixture).dispatchEvent(new Event("blur"));
        await fixture.whenStable();

        expect(saved).not.toHaveBeenCalled();
        expect(field(fixture).getAttribute("aria-invalid")).toBe("true");
    });
});
