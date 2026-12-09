import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { deleteAccount, listAccounts } from "@buddy/api-client";
import type { Account } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFailure, createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import {
    createFakeHouseholdContext,
    provideFakeHouseholdContext,
    TEST_HOUSEHOLD
} from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../../core/notifications/notifier.service";
import { AccountsPageComponent } from "./accounts-page.component";

const JOINT: Account = {
    householdId: TEST_HOUSEHOLD.id,
    id: "0193f5a0-0000-7000-8000-0000000000c1",
    name: "Joint",
    note: null
};

async function settle(fixture: ComponentFixture<AccountsPageComponent>): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await fixture.whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }
}

describe("the accounts page", () => {
    let api: FakeApi;

    beforeEach(() => {
        api = createFakeApi();
        api.handlers.set(listAccounts, () => [JOINT]);
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideFakeApi(api),
                provideFakeHouseholdContext(createFakeHouseholdContext()),
                provideFakeRealtime(createFakeRealtime()),
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("lists the expenses that still use an account it cannot delete (ACCOUNT_IN_USE)", async () => {
        expect.hasAssertions();

        api.handlers.set(deleteAccount, () =>
            apiFailure(
                new HttpErrorResponse({
                    error: {
                        code: "ACCOUNT_IN_USE",
                        expenses: [
                            { id: "0193f5a0-0000-7000-8000-0000000000e1", kind: "fixed", name: "Rent" },
                            { id: "0193f5a0-0000-7000-8000-0000000000e2", kind: "variable", name: "Groceries" }
                        ],
                        message: "in use"
                    },
                    status: 409
                })
            )
        );
        const fixture = TestBed.createComponent(AccountsPageComponent);
        await settle(fixture);
        (fixture.nativeElement as HTMLElement)
            .querySelector<HTMLButtonElement>('button[aria-label="Delete Joint"]')
            ?.click();
        await settle(fixture);
        document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(deleteAccount, { householdId: TEST_HOUSEHOLD.id, id: JOINT.id });
        expect(
            [...document.querySelectorAll('[data-testid="account-in-use-expenses"] li')].map((item) =>
                [...item.querySelectorAll("span")].map((span) => span.textContent.trim()).join(" ")
            )
        ).toStrictEqual(["Rent Fixed expense", "Groceries Variable expense"]);
        expect(document.querySelector('[role="alertdialog"] h2')?.textContent.trim()).toBe("Joint is still in use");
    });
});
