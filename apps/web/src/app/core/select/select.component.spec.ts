import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

import { required } from "../../../testing/dom";
import { SelectComponent } from "./select.component";

const OPTIONS = [
    { label: "Joint", value: "joint" },
    { label: "Savings", value: "savings" }
];

describe("the select", () => {
    async function render(inputs: Record<string, unknown>): Promise<ComponentFixture<SelectComponent>> {
        const fixture = TestBed.createComponent(SelectComponent);
        fixture.componentRef.setInput("options", OPTIONS);
        fixture.componentRef.setInput("triggerId", "account");
        for (const [name, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(name, value);
        }
        await fixture.whenStable();
        return fixture;
    }

    function trigger(fixture: ComponentFixture<SelectComponent>): HTMLButtonElement {
        return required((fixture.nativeElement as HTMLElement).querySelector("button"), "trigger");
    }

    function container(fixture: ComponentFixture<SelectComponent>): HTMLElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>("[data-floating-field]");
    }

    it("names its trigger with a floating label, required with its asterisk", async () => {
        expect.hasAssertions();

        const fixture = await render({ ariaLabel: "Account of Rent", label: "Account", required: true });
        const label = required((fixture.nativeElement as HTMLElement).querySelector("label"), "label");

        expect(label.textContent.trim()).toBe("Account");
        expect(label.htmlFor).toBe(trigger(fixture).id);
        expect(label.dataset["required"]).toBe("true");
        expect(trigger(fixture).getAttribute("aria-required")).toBe("true");
        expect(trigger(fixture).getAttribute("aria-label")).toBe("Account of Rent");
    });

    it("keeps the label up once an option is chosen, and shows the placeholder only then", async () => {
        expect.hasAssertions();

        const fixture = await render({ label: "Account", placeholder: "Ex: Joint account" });

        expect(container(fixture)?.dataset["floated"]).toBeUndefined();
        expect(trigger(fixture).textContent).not.toContain("Ex: Joint account");

        fixture.componentRef.setInput("value", "savings");
        await fixture.whenStable();

        expect(container(fixture)?.dataset["floated"]).toBe("true");
        expect(trigger(fixture).textContent).toContain("Savings");
    });

    it("has no floating label when plain, its label naming the trigger", async () => {
        expect.hasAssertions();

        const fixture = await render({ label: "Month", plain: true, value: "joint" });

        expect(container(fixture)).toBeNull();
        expect(trigger(fixture).getAttribute("aria-label")).toBe("Month");
        expect(trigger(fixture).getAttribute("aria-required")).toBeNull();
    });
});
