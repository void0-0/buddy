import { computed, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { Household } from "@buddy/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Banner, BannerAction } from "../banners/banner";
import { BannerService } from "../banners/banner.service";
import { ARCHIVED_HOUSEHOLD_BANNER_ID, watchArchivedHousehold } from "./archived-household-banner";
import { HouseholdContextService } from "./household-context.service";

const MAPLE: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000002", name: "Maple" };
const BIRCH: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000003", name: "Birch" };

/** Runs a callback action of a banner. */
async function trigger(action: BannerAction | undefined): Promise<void> {
    if (action !== undefined && "run" in action) {
        await action.run();
    }
}

/** The actions of a banner (none when there is no banner). */
function actionsOf(banner: Banner | undefined): readonly BannerAction[] {
    return banner?.actions ?? [];
}

describe("the archived household banner", () => {
    let current: ReturnType<typeof signal<Household | null>>;
    let unarchive: ReturnType<typeof vi.fn<(id: string) => Promise<void>>>;
    let select: ReturnType<typeof vi.fn<(id: string) => void>>;
    let banners: BannerService;

    beforeEach(() => {
        current = signal<Household | null>(MAPLE);
        unarchive = vi.fn<(id: string) => Promise<void>>(async () => Promise.resolve());
        select = vi.fn<(id: string) => void>();
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: HouseholdContextService,
                    useValue: {
                        activeHouseholds: computed(() => [BIRCH]),
                        current,
                        isReadOnly: computed(() => (current()?.archivedAt ?? null) !== null),
                        select,
                        unarchive
                    }
                }
            ]
        });
        banners = TestBed.inject(BannerService);
        TestBed.runInInjectionContext(() => {
            watchArchivedHousehold();
        });
    });

    it("appears while the current household is archived, with unarchive and switch actions", async () => {
        expect.hasAssertions();

        TestBed.tick();

        expect(banners.banners()).toStrictEqual([]);

        current.set({ ...MAPLE, archivedAt: "2026-02-01T00:00:00.000Z" });
        TestBed.tick();
        const [banner] = banners.banners();

        expect(banner).toMatchObject({ id: ARCHIVED_HOUSEHOLD_BANNER_ID, params: { name: "Maple" }, tone: "warning" });

        const [unarchiveAction, switchAction] = actionsOf(banner);
        await trigger(unarchiveAction);
        await trigger(switchAction);

        expect(unarchive).toHaveBeenCalledWith(MAPLE.id);
        expect(select).toHaveBeenCalledWith(BIRCH.id);
    });

    it("goes away once the household is active again", () => {
        expect.hasAssertions();

        current.set({ ...MAPLE, archivedAt: "2026-02-01T00:00:00.000Z" });
        TestBed.tick();
        current.set(MAPLE);
        TestBed.tick();

        expect(banners.banners()).toStrictEqual([]);
    });
});
