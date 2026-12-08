import { TZDate } from "@date-fns/tz";
import { describe, expect, it } from "vitest";

import { householdFixture } from "../testing/household.mock";
import { HouseholdArchivedException } from "./exceptions/household-archived.exception";
import { LastActiveHouseholdException } from "./exceptions/last-active-household.exception";

const NOW = new TZDate(2026, 11, 8, 10, 0, "America/Toronto");
const EARLIER = new TZDate(2026, 11, 1, 10, 0, "America/Toronto");

describe("Household", () => {
    describe("archive", () => {
        it("archives an active household while another one stays active", () => {
            expect.hasAssertions();

            const home = householdFixture();

            expect(home.archive(NOW, 2)).toBe(true);
            expect(home.archivedAt).toBe(NOW);
            expect(home.isArchived()).toBe(true);
        });

        it.each([1, 0])("refuses to archive the last active household (%i active)", (activeCount) => {
            expect.hasAssertions();

            const home = householdFixture();

            expect(() => home.archive(NOW, activeCount)).toThrow(LastActiveHouseholdException);
            expect(home.isArchived()).toBe(false);
        });

        it("changes nothing on an archived household", () => {
            expect.hasAssertions();

            const home = householdFixture({ archivedAt: EARLIER });

            expect(home.archive(NOW, 1)).toBe(false);
            expect(home.archivedAt).toBe(EARLIER);
        });
    });

    describe("unarchive", () => {
        it("makes an archived household active again", () => {
            expect.hasAssertions();

            const home = householdFixture({ archivedAt: NOW });

            expect(home.unarchive()).toBe(true);
            expect(home.archivedAt).toBeNull();
        });

        it("changes nothing on an active household", () => {
            expect.hasAssertions();

            expect(householdFixture().unarchive()).toBe(false);
        });
    });

    describe("rename", () => {
        it("renames an active household", () => {
            expect.hasAssertions();

            const home = householdFixture();
            home.rename("Cottage");

            expect(home.name).toBe("Cottage");
        });

        it("refuses to rename an archived household", () => {
            expect.hasAssertions();

            const home = householdFixture({ archivedAt: NOW });

            expect(() => {
                home.rename("Cottage");
            }).toThrow(HouseholdArchivedException);
            expect(home.name).toBe("Home");
        });
    });

    describe("assertDeletable", () => {
        it("accepts an active household while another one stays active", () => {
            expect.hasAssertions();

            expect(() => {
                householdFixture().assertDeletable(2);
            }).not.toThrow();
        });

        it("refuses the last active household", () => {
            expect.hasAssertions();

            expect(() => {
                householdFixture().assertDeletable(1);
            }).toThrow(LastActiveHouseholdException);
        });

        it("accepts an archived household", () => {
            expect.hasAssertions();

            expect(() => {
                householdFixture({ archivedAt: NOW }).assertDeletable(1);
            }).not.toThrow();
        });
    });
});
