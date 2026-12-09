import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { archiveHousehold } from "@buddy/api-client";
import type { Household } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFailure, createFakeApi, provideFakeApi } from "../../../../testing/fake-api";
import type { FakeApi } from "../../../../testing/fake-api";
import { createFakeHouseholdContext, provideFakeHouseholdContext } from "../../../../testing/fake-household-context";
import type { FakeHouseholdContext } from "../../../../testing/fake-household-context";
import { translocoTesting } from "../../../../testing/transloco-testing";
import { Notifier } from "../../notifications/notifier.service";
import { HouseholdsPageComponent } from "./households-page.component";

const MAPLE: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-0000000000a1", name: "Maple" };
const COTTAGE: Household = {
    archivedAt: "2026-01-01T00:00:00.000Z",
    id: "0193f5a0-0000-7000-8000-0000000000a2",
    name: "Cottage"
};

async function settle(fixture: ComponentFixture<HouseholdsPageComponent>): Promise<void> {
    await fixture.whenStable();
    await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
    });
    await fixture.whenStable();
}

describe("the households page", () => {
    let api: FakeApi;
    let households: FakeHouseholdContext;
    let notifyError: ReturnType<typeof vi.fn<(error: unknown) => void>>;

    beforeEach(() => {
        api = createFakeApi();
        households = createFakeHouseholdContext(MAPLE);
        households.households.set([MAPLE, COTTAGE]);
        notifyError = vi.fn<(error: unknown) => void>();
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter([]),
                provideFakeApi(api),
                provideFakeHouseholdContext(households),
                { provide: Notifier, useValue: { error: notifyError, success: vi.fn<() => void>() } }
            ]
        });
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    async function render(): Promise<ComponentFixture<HouseholdsPageComponent>> {
        const fixture = TestBed.createComponent(HouseholdsPageComponent);
        await settle(fixture);
        return fixture;
    }

    it("lists the active households apart from the archived ones", async () => {
        expect.hasAssertions();

        const host = (await render()).nativeElement as HTMLElement;

        expect(
            [...host.querySelectorAll<HTMLInputElement>('[data-testid="active-households"] input')].map(
                (input) => input.value
            )
        ).toStrictEqual(["Maple"]);
        expect(host.querySelector('[data-testid="archived-households"]')?.textContent).toContain("Cottage");
    });

    it("disables archive and delete on the last active household, and says why", async () => {
        expect.hasAssertions();

        const host = (await render()).nativeElement as HTMLElement;

        expect(host.querySelector<HTMLButtonElement>('button[aria-label="Archive Maple"]')?.disabled).toBe(true);
        expect(host.querySelector<HTMLButtonElement>('button[aria-label="Delete Maple"]')?.disabled).toBe(true);
        expect(host.querySelector('[data-testid="last-active-hint"]')?.textContent.trim()).toBe(
            "This is your only active household: create another one to archive or delete it."
        );
    });

    it("still reports LAST_ACTIVE_HOUSEHOLD when the API refuses an archive", async () => {
        expect.hasAssertions();

        households.households.set([MAPLE, { ...COTTAGE, archivedAt: null }]);
        const refusal = new HttpErrorResponse({
            error: { code: "LAST_ACTIVE_HOUSEHOLD", message: "last" },
            status: 409
        });
        api.handlers.set(archiveHousehold, () => apiFailure(refusal));
        const fixture = await render();
        (fixture.nativeElement as HTMLElement)
            .querySelector<HTMLButtonElement>('button[aria-label="Archive Maple"]')
            ?.click();
        await settle(fixture);

        expect(notifyError).toHaveBeenCalledExactlyOnceWith(refusal);
    });

    it("opens an archived household read-only", async () => {
        expect.hasAssertions();

        const navigate = vi.spyOn(TestBed.inject(Router), "navigateByUrl").mockResolvedValue(true);
        const fixture = await render();
        const archived = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="archived-households"]');
        archived?.querySelector<HTMLButtonElement>("button")?.click();
        await settle(fixture);

        expect(households.select).toHaveBeenCalledExactlyOnceWith(COTTAGE.id);
        expect(navigate).toHaveBeenCalledExactlyOnceWith("/");
    });

    it("deletes a household after a confirmation", async () => {
        expect.hasAssertions();

        const fixture = await render();
        (fixture.nativeElement as HTMLElement)
            .querySelector<HTMLButtonElement>('button[aria-label="Delete Cottage"]')
            ?.click();
        await settle(fixture);

        expect(document.querySelector('[role="alertdialog"] h2')?.textContent.trim()).toBe("Delete Cottage?");

        document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
        await settle(fixture);

        expect(households.delete).toHaveBeenCalledExactlyOnceWith(COTTAGE.id);
    });
});
