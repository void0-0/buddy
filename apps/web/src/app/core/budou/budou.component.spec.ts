import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

import { BUDOU_STATES, BudouComponent } from "./budou.component";

/** The computed animation name of an element inside Budou. */
function animationOf(host: HTMLElement, selector: string): string {
    const element = host.querySelector(selector);
    if (element === null) {
        throw new Error(`No element ${selector}`);
    }
    return getComputedStyle(element).animationName;
}

describe("the Budou component", () => {
    it.each(BUDOU_STATES.map((state) => [state]))("draws the %s state inline", async (state) => {
        expect.hasAssertions();

        const fixture = TestBed.createComponent(BudouComponent);
        fixture.componentRef.setInput("state", state);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;

        expect(host.dataset["state"]).toBe(state);
        expect(host.querySelector(`buddy-budou-${state}-art svg`)).not.toBeNull();
        expect(host.querySelectorAll("svg")).toHaveLength(1);
    });

    it("animates each state, through its host class", async () => {
        expect.hasAssertions();

        const fixture = TestBed.createComponent(BudouComponent);
        await fixture.whenStable();

        expect(animationOf(fixture.nativeElement as HTMLElement, "buddy-budou-idle-art svg")).toContain("budou-bob");

        fixture.componentRef.setInput("state", "celebrate");
        await fixture.whenStable();

        expect(animationOf(fixture.nativeElement as HTMLElement, ".budou-arm")).toContain("budou-wave");
    });

    it("draws with theme variables, so he follows the theme", async () => {
        expect.hasAssertions();

        const fixture = TestBed.createComponent(BudouComponent);
        await fixture.whenStable();
        const fills = [...(fixture.nativeElement as HTMLElement).querySelectorAll("[fill]")].map((element) =>
            element.getAttribute("fill")
        );

        expect(fills.some((fill) => fill?.startsWith("var(--budou-fur") === true)).toBe(true);
        expect(fills.some((fill) => fill?.startsWith("var(--tertiary") === true)).toBe(true);
        expect(fills.some((fill) => fill?.startsWith("var(--primary") === true)).toBe(true);
    });

    it("is decorative by default, and an image when labelled", async () => {
        expect.hasAssertions();

        const fixture = TestBed.createComponent(BudouComponent);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;

        expect(host.getAttribute("aria-hidden")).toBe("true");
        expect(host.getAttribute("role")).toBeNull();

        fixture.componentRef.setInput("label", "Budou");
        await fixture.whenStable();

        expect(host.getAttribute("aria-hidden")).toBeNull();
        expect(host.getAttribute("role")).toBe("img");
        expect(host.getAttribute("aria-label")).toBe("Budou");
    });
});
