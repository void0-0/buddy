import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { createParticipant, listParticipants, updateParticipant } from "@buddy/api-client";
import type { Participant } from "@buddy/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFailure, createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import {
    createFakeHouseholdContext,
    provideFakeHouseholdContext,
    TEST_HOUSEHOLD
} from "../../../testing/fake-household-context";
import type { FakeHouseholdContext } from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import type { FakeRealtime } from "../../../testing/fake-realtime";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../../core/notifications/notifier.service";
import { ParticipantsPageComponent } from "./participants-page.component";

const ALEX: Participant = {
    householdId: TEST_HOUSEHOLD.id,
    id: "0193f5a0-0000-7000-8000-0000000000b1",
    name: "Alex",
    sortOrder: 0
};
const SAM: Participant = {
    householdId: TEST_HOUSEHOLD.id,
    id: "0193f5a0-0000-7000-8000-0000000000b2",
    name: "Sam",
    sortOrder: 1
};

const NAME_ALREADY_USED = new HttpErrorResponse({
    error: { code: "NAME_ALREADY_USED", message: "taken" },
    status: 409
});

async function settle(fixture: ComponentFixture<ParticipantsPageComponent>): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await fixture.whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }
}

function typeInto(input: HTMLInputElement | null | undefined, value: string): void {
    if (!input) {
        throw new Error("No input");
    }
    input.value = value;
    input.dispatchEvent(new Event("input"));
}

describe("the participants page", () => {
    let api: FakeApi;
    let households: FakeHouseholdContext;
    let realtime: FakeRealtime;

    beforeEach(() => {
        api = createFakeApi();
        households = createFakeHouseholdContext();
        realtime = createFakeRealtime();
        api.handlers.set(listParticipants, () => [SAM, ALEX]);
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideFakeApi(api),
                provideFakeHouseholdContext(households),
                provideFakeRealtime(realtime),
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    async function render(): Promise<ComponentFixture<ParticipantsPageComponent>> {
        const fixture = TestBed.createComponent(ParticipantsPageComponent);
        await settle(fixture);
        return fixture;
    }

    it("lists the participants in their order and follows the changes made elsewhere", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const names = (): string[] =>
            [
                ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
                    '[data-testid="participant-row"] input'
                )
            ].map((input) => input.value);

        expect(names()).toStrictEqual(["Alex", "Sam"]);

        api.handlers.set(listParticipants, () => [SAM]);
        realtime.emit("participant");
        await settle(fixture);

        expect(names()).toStrictEqual(["Sam"]);
    });

    it("shows NAME_ALREADY_USED next to the quick-add row", async () => {
        expect.hasAssertions();

        api.handlers.set(createParticipant, () => apiFailure(NAME_ALREADY_USED));
        const fixture = await render();
        const host = fixture.nativeElement as HTMLElement;
        typeInto(host.querySelector<HTMLInputElement>("#new-participant-name"), "alex");
        host.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
        await settle(fixture);

        expect(host.querySelector("#new-participant-errors")?.textContent.trim()).toBe(
            "This name is already taken in this household."
        );
    });

    it("renames in place and shows NAME_ALREADY_USED under the name, putting it back", async () => {
        expect.hasAssertions();

        api.handlers.set(updateParticipant, () => apiFailure(NAME_ALREADY_USED));
        const fixture = await render();
        const host = fixture.nativeElement as HTMLElement;
        const input = host.querySelector<HTMLInputElement>('[data-testid="participant-row"] input');
        typeInto(input, "Sam");
        input?.dispatchEvent(new Event("blur"));
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(updateParticipant, {
            body: { name: "Sam" },
            householdId: TEST_HOUSEHOLD.id,
            id: ALEX.id
        });
        expect(host.querySelector('[data-testid="inline-text-error"]')?.textContent.trim()).toBe(
            "This name is already taken in this household."
        );
    });

    it("hides every write while the household is archived", async () => {
        expect.hasAssertions();

        households.current.set({ ...TEST_HOUSEHOLD, archivedAt: "2026-01-01T00:00:00.000Z" });
        const fixture = await render();
        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector("form")).toBeNull();
        expect(host.querySelectorAll('[data-testid="participant-row"] button')).toHaveLength(0);
        expect([...host.querySelectorAll("input")].every((input) => input.disabled)).toBe(true);
    });

    it("reloads the participants when a reorder is only partly saved", async () => {
        expect.hasAssertions();

        const answers = [ALEX, apiFailure(new HttpErrorResponse({ status: 0 }))];
        let calls = 0;
        api.handlers.set(updateParticipant, () => answers[calls++]);
        const fixture = await render();
        const reads = (): number => api.invoke.mock.calls.filter(([fn]) => fn === listParticipants).length;
        const before = reads();
        (fixture.nativeElement as HTMLElement)
            .querySelector<HTMLButtonElement>('button[aria-label="Move Sam up"]')
            ?.click();
        await settle(fixture);

        expect(calls).toBe(2);
        expect(reads()).toBe(before + 1);
    });
});
