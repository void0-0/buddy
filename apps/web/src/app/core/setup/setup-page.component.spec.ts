import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import type { Household } from "@buddy/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import { translocoTesting } from "../../../testing/transloco-testing";
import { HouseholdContextService } from "../households/household-context.service";
import { SetupPageComponent } from "./setup-page.component";

const MAPLE: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000002", name: "Maple" };

/** Types a value into an input, as a user would. */
function typeInto(host: HTMLElement, selector: string, value: string): void {
    const input = host.querySelector<HTMLInputElement>(selector);
    if (input === null) {
        throw new Error(`No input ${selector}`);
    }
    input.value = value;
    input.dispatchEvent(new Event("input"));
}

describe("the setup page", () => {
    let create: ReturnType<typeof vi.fn<(name: string) => Promise<Household>>>;

    beforeEach(() => {
        create = vi.fn<(name: string) => Promise<Household>>(async () => Promise.resolve(MAPLE));
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter([]),
                provideFakeApi(createFakeApi()),
                { provide: HouseholdContextService, useValue: { create } }
            ]
        });
    });

    async function submit(host: HTMLElement): Promise<void> {
        host.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }

    it("shows the validation message of an empty name, without calling the API", async () => {
        expect.hasAssertions();

        const fixture = TestBed.createComponent(SetupPageComponent);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        await submit(host);
        await fixture.whenStable();

        expect(host.querySelector("#household-name-errors")?.textContent.trim()).toBe("This field is required.");
        expect(create).not.toHaveBeenCalled();
    });

    it("creates the household and points to the next step", async () => {
        expect.hasAssertions();

        const fixture = TestBed.createComponent(SetupPageComponent);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        typeInto(host, "#household-name", "  Maple ");
        await submit(host);
        await fixture.whenStable();

        expect(create).toHaveBeenCalledWith("Maple");
        expect(host.querySelector('[data-testid="setup-created"] h2')?.textContent.trim()).toBe("Maple is ready!");
    });
});
