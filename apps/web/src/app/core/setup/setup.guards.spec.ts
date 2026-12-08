import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router, UrlTree } from "@angular/router";
import { getSetupStatus } from "@buddy/api-client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { HouseholdContextService } from "../households/household-context.service";
import { SetupStatusService } from "./setup-status.service";
import { setupGuard, setupPageGuard } from "./setup.guards";

describe("setup guards", () => {
    let api: FakeApi;
    let setupRequired: boolean;
    let ensureLoaded: ReturnType<typeof vi.fn<() => Promise<void>>>;

    beforeEach(() => {
        setupRequired = true;
        api = createFakeApi();
        api.handlers.set(getSetupStatus, () => ({ setupRequired }));
        ensureLoaded = vi.fn<() => Promise<void>>(async () => Promise.resolve());
        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                provideFakeApi(api),
                { provide: HouseholdContextService, useValue: { ensureLoaded } }
            ]
        });
    });

    async function run(guard: typeof setupGuard): Promise<unknown> {
        const state = TestBed.inject(Router).routerState.snapshot;
        return TestBed.runInInjectionContext(async () => guard(state.root, state));
    }

    function serialize(result: unknown): string {
        return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : String(result);
    }

    it("sends every app page to /setup while no household exists", async () => {
        expect.hasAssertions();
        expect(serialize(await run(setupGuard))).toBe("/setup");
        expect(ensureLoaded).not.toHaveBeenCalled();
    });

    it("opens app pages once a household exists, with the households loaded", async () => {
        expect.hasAssertions();

        setupRequired = false;

        await expect(run(setupGuard)).resolves.toBe(true);
        expect(ensureLoaded).toHaveBeenCalledTimes(1);
    });

    it("opens /setup only while the setup is needed", async () => {
        expect.hasAssertions();
        await expect(run(setupPageGuard)).resolves.toBe(true);

        setupRequired = false;

        expect(serialize(await run(setupPageGuard))).toBe("/");
    });

    it("leads to the API unavailable page when the API cannot be reached", async () => {
        expect.hasAssertions();

        api.invoke.mockRejectedValue(new HttpErrorResponse({ status: 0 }));

        expect(serialize(await run(setupGuard))).toMatch(/^\/unavailable\?returnUrl=/u);
        expect(serialize(await run(setupPageGuard))).toMatch(/^\/unavailable\?returnUrl=/u);
    });

    it("stops asking the API once the setup is done, until it is reset", async () => {
        expect.hasAssertions();

        const status = TestBed.inject(SetupStatusService);

        await expect(status.isSetupRequired()).resolves.toBe(true);

        status.markDone();

        await expect(status.isSetupRequired()).resolves.toBe(false);
        expect(api.invoke).toHaveBeenCalledTimes(1);

        status.reset();

        await expect(status.isSetupRequired()).resolves.toBe(true);
    });
});
