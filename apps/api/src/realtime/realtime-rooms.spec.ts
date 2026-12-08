import { describe, expect, it } from "vitest";

import { APP_ROOM, householdRoom, isHouseholdRoom, roomOf } from "./realtime-rooms";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

describe("realtime rooms", () => {
    it("publishes a household-scoped event to its household room", () => {
        expect.hasAssertions();
        expect(roomOf({ action: "created", entity: "participant", householdId: HOUSEHOLD_ID, id: HOUSEHOLD_ID })).toBe(
            `household:${HOUSEHOLD_ID}`
        );
    });

    it("publishes an app-wide event to the app room", () => {
        expect.hasAssertions();
        expect(roomOf({ action: "updated", entity: "setting", id: "app" })).toBe(APP_ROOM);
    });

    it("recognizes household rooms", () => {
        expect.hasAssertions();
        expect(isHouseholdRoom(householdRoom(HOUSEHOLD_ID))).toBe(true);
        expect(isHouseholdRoom(APP_ROOM)).toBe(false);
    });
});
