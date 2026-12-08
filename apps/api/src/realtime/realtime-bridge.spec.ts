import { Logger } from "@nestjs/common";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";

import { RealtimeBridge } from "./realtime-bridge";
import { RealtimeGateway } from "./realtime.gateway";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

describe("RealtimeBridge", () => {
    let bridge: RealtimeBridge;
    let gateway: Mocked<RealtimeGateway>;
    let logError: MockInstance<Logger["error"]>;

    beforeEach(async () => {
        logError = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
        const { unit, unitRef } = await TestBed.solitary(RealtimeBridge).compile();
        bridge = unit;
        gateway = unitRef.get(RealtimeGateway);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("keeps the origin socket of the event", () => {
        expect.hasAssertions();

        bridge.forward({ action: "updated", entity: "setting", id: "app", originSocketId: "Ab3_x-9QzLmNoPqRsTuV" });

        expect(gateway.broadcast).toHaveBeenCalledWith("app", {
            action: "updated",
            entity: "setting",
            id: "app",
            originSocketId: "Ab3_x-9QzLmNoPqRsTuV"
        });
    });

    it("sends a household event to its household room", () => {
        expect.hasAssertions();

        bridge.forward({ action: "created", entity: "participant", householdId: HOUSEHOLD_ID, id: HOUSEHOLD_ID });

        expect(gateway.broadcast).toHaveBeenCalledWith(`household:${HOUSEHOLD_ID}`, {
            action: "created",
            entity: "participant",
            householdId: HOUSEHOLD_ID,
            id: HOUSEHOLD_ID
        });
    });

    it("sends an app-wide event to the app room, without undeclared keys", () => {
        expect.hasAssertions();

        bridge.forward({ action: "updated", entity: "setting", id: "app", secret: "leak" });

        expect(gateway.broadcast).toHaveBeenCalledWith("app", { action: "updated", entity: "setting", id: "app" });
    });

    it("drops an invalid event", () => {
        expect.hasAssertions();

        bridge.forward({ action: "moved", entity: "sheet", id: "" });

        expect(gateway.broadcast).not.toHaveBeenCalled();
        expect(logError).toHaveBeenCalledTimes(1);
    });

    it("never throws when sending fails", () => {
        expect.hasAssertions();

        gateway.broadcast.mockImplementation(() => {
            throw new Error("socket closed");
        });

        expect(() => {
            bridge.forward({ action: "updated", entity: "setting", id: "app" });
        }).not.toThrow();
        expect(logError).toHaveBeenCalledTimes(1);
    });
});
