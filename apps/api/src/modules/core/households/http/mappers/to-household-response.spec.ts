import { householdSchema } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { HOUSEHOLD_ID, householdFixture } from "../../testing/household.mock";
import { toHouseholdResponse } from "./to-household-response";

describe("toHouseholdResponse", () => {
    it("maps an active household", () => {
        expect.hasAssertions();

        expect(toHouseholdResponse(householdFixture())).toStrictEqual({
            archivedAt: null,
            id: HOUSEHOLD_ID,
            name: "Home"
        });
    });

    it("formats archivedAt as an ISO 8601 date-time accepted by the contract", () => {
        expect.hasAssertions();

        const response = toHouseholdResponse(
            householdFixture({ archivedAt: new TZDate(2026, 11, 8, 10, 0, "America/Toronto") })
        );

        expect(response.archivedAt).toBe("2026-12-08T10:00:00-05:00");
        expect(householdSchema(response)).not.toBeInstanceOf(type.errors);
    });
});
