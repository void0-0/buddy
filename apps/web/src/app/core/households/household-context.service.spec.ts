import { TestBed } from "@angular/core/testing";
import { createHousehold, deleteHousehold, listHouseholds, unarchiveHousehold } from "@buddy/api-client";
import type { Household } from "@buddy/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { CURRENT_HOUSEHOLD_STORAGE_KEY, HouseholdContextService } from "./household-context.service";
import { HouseholdNotifier } from "./household-notifier.service";

const ARCHIVED: Household = {
    archivedAt: "2026-01-01T00:00:00.000Z",
    id: "0193f5a0-0000-7000-8000-000000000001",
    name: "Cottage"
};
const MAPLE: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000002", name: "Maple" };
const STUDIO: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000003", name: "Studio" };

describe("the household context", () => {
    let api: FakeApi;
    let households: Household[];
    let notifyCurrentDeleted: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
        localStorage.clear();
        households = [ARCHIVED, MAPLE, STUDIO];
        api = createFakeApi();
        api.handlers.set(listHouseholds, () => households);
        notifyCurrentDeleted = vi.fn<() => void>();
        configure();
    });

    function configure(): void {
        TestBed.configureTestingModule({
            providers: [provideFakeApi(api), { provide: HouseholdNotifier, useValue: { notifyCurrentDeleted } }]
        });
    }

    it("falls back to the first active household when none is stored", async () => {
        expect.hasAssertions();

        const service = TestBed.inject(HouseholdContextService);
        await service.load();

        expect(service.current()).toStrictEqual(MAPLE);
        expect(service.activeHouseholds()).toStrictEqual([MAPLE, STUDIO]);
        expect(service.archivedHouseholds()).toStrictEqual([ARCHIVED]);
        expect(service.loaded()).toBe(true);
    });

    it("restores the stored household", async () => {
        expect.hasAssertions();

        localStorage.setItem(CURRENT_HOUSEHOLD_STORAGE_KEY, STUDIO.id);
        const service = TestBed.inject(HouseholdContextService);
        await service.load();

        expect(service.current()).toStrictEqual(STUDIO);
    });

    it("ignores a stored household that is archived or gone", async () => {
        expect.hasAssertions();

        localStorage.setItem(CURRENT_HOUSEHOLD_STORAGE_KEY, ARCHIVED.id);
        const service = TestBed.inject(HouseholdContextService);
        await service.load();

        expect(service.current()).toStrictEqual(MAPLE);

        localStorage.setItem(CURRENT_HOUSEHOLD_STORAGE_KEY, "0193f5a0-0000-7000-8000-00000000dead");
        TestBed.resetTestingModule();
        configure();
        const fresh = TestBed.inject(HouseholdContextService);
        await fresh.load();

        expect(fresh.current()).toStrictEqual(MAPLE);
    });

    it("persists the selected household and keeps it across reloads", async () => {
        expect.hasAssertions();

        const service = TestBed.inject(HouseholdContextService);
        await service.load();
        service.select(STUDIO.id);
        await service.load();

        expect(service.current()).toStrictEqual(STUDIO);
        expect(localStorage.getItem(CURRENT_HOUSEHOLD_STORAGE_KEY)).toBe(STUDIO.id);
    });

    it("falls back to the first active household, with a toast, when the current one is deleted elsewhere", async () => {
        expect.hasAssertions();

        const service = TestBed.inject(HouseholdContextService);
        await service.load();
        service.select(STUDIO.id);
        households = [ARCHIVED, MAPLE];
        await service.load();

        expect(service.current()).toStrictEqual(MAPLE);
        expect(notifyCurrentDeleted).toHaveBeenCalledTimes(1);
    });

    it("falls back to the first active household without the toast when the current one is deleted here", async () => {
        expect.hasAssertions();

        const service = TestBed.inject(HouseholdContextService);
        await service.load();
        service.select(MAPLE.id);
        api.handlers.set(deleteHousehold, () => {
            households = [ARCHIVED, STUDIO];
            return undefined;
        });
        await service.delete(MAPLE.id);

        expect(service.current()?.id).toBe(STUDIO.id);
        expect(notifyCurrentDeleted).not.toHaveBeenCalled();
    });

    it("stays on the current household, read-only, when it is archived elsewhere", async () => {
        expect.hasAssertions();

        const service = TestBed.inject(HouseholdContextService);
        await service.load();

        expect(service.isReadOnly()).toBe(false);

        const archivedMaple: Household = { ...MAPLE, archivedAt: "2026-02-01T00:00:00.000Z" };
        households = [ARCHIVED, archivedMaple, STUDIO];
        await service.load();

        expect(service.current()).toStrictEqual(archivedMaple);
        expect(service.isReadOnly()).toBe(true);
        expect(notifyCurrentDeleted).not.toHaveBeenCalled();
    });

    it("unarchives a household and reloads the list", async () => {
        expect.hasAssertions();

        api.handlers.set(unarchiveHousehold, () => {
            households = [{ ...ARCHIVED, archivedAt: null }, MAPLE, STUDIO];
            return households[0];
        });
        const service = TestBed.inject(HouseholdContextService);
        await service.load();
        await service.unarchive(ARCHIVED.id);

        expect(api.invoke).toHaveBeenCalledWith(unarchiveHousehold, { id: ARCHIVED.id });
        expect(service.archivedHouseholds()).toStrictEqual([]);
    });

    it("creates a household and makes it current", async () => {
        expect.hasAssertions();

        const created: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000004", name: "Lake" };
        api.handlers.set(createHousehold, () => {
            households = [...households, created];
            return created;
        });
        const service = TestBed.inject(HouseholdContextService);
        await service.load();

        await expect(service.create("Lake")).resolves.toStrictEqual(created);
        expect(service.current()).toStrictEqual(created);
        expect(api.invoke).toHaveBeenCalledWith(createHousehold, { body: { name: "Lake" } });
    });
});
