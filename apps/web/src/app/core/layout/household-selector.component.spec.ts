import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import type { Household } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeHouseholdContext, provideFakeHouseholdContext } from "../../../testing/fake-household-context";
import type { FakeHouseholdContext } from "../../../testing/fake-household-context";
import { translocoTesting } from "../../../testing/transloco-testing";
import { HouseholdSelectorComponent } from "./household-selector.component";

const MAPLE: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-0000000000a1", name: "maple" };
const COTTAGE: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-0000000000a2", name: "Cottage" };

describe("the household selector", () => {
    let households: FakeHouseholdContext;

    beforeEach(() => {
        households = createFakeHouseholdContext(MAPLE);
        households.households.set([MAPLE, COTTAGE]);
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [provideFakeHouseholdContext(households)]
        });
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    async function render(compact: boolean): Promise<ComponentFixture<HouseholdSelectorComponent>> {
        const fixture = TestBed.createComponent(HouseholdSelectorComponent);
        fixture.componentRef.setInput("compact", compact);
        await fixture.whenStable();
        return fixture;
    }

    function trigger(fixture: ComponentFixture<HouseholdSelectorComponent>): HTMLButtonElement {
        const host = fixture.nativeElement as HTMLElement;
        return required(host.querySelector<HTMLButtonElement>('[data-testid="household-trigger"]'), "trigger");
    }

    it("shows the current household's name, full width", async () => {
        expect.hasAssertions();

        const button = trigger(await render(false));

        expect(button.textContent).toContain("maple");
        expect(button.classList).toContain("w-full");
        expect(button.getAttribute("aria-label")).toBe("Household: maple");
    });

    it("compact, shows a round badge with the household's initial and the same label", async () => {
        expect.hasAssertions();

        const button = trigger(await render(true));

        expect(button.textContent.trim()).toBe("M");
        expect(button.classList).toContain("rounded-full");
        expect(button.getAttribute("aria-label")).toBe("Household: maple");
    });

    it("lists the active households to switch to, and nothing else", async () => {
        expect.hasAssertions();

        const fixture = await render(true);
        trigger(fixture).click();
        await fixture.whenStable();
        const items = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')];

        expect(items.map((item) => item.textContent.trim())).toStrictEqual(["maple", "Cottage"]);
        expect(document.querySelector('a[href="/participants"]')).toBeNull();

        required(items[1] as HTMLElement | undefined, "Cottage").click();

        expect(households.select).toHaveBeenCalledExactlyOnceWith(COTTAGE.id);
    });
});
