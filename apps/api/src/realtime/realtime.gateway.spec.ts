import type { RealtimeEvent } from "@buddy/contracts";
import { Logger } from "@nestjs/common";
import type { Server, Socket } from "socket.io";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HouseholdRoomAccess } from "./household-room-access";
import { RealtimeGateway } from "./realtime.gateway";

const HOUSEHOLD_A = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const HOUSEHOLD_B = "019b0e2a-4d5e-7f60-9b7c-8d9e0f1a2b3c";
const UNKNOWN_HOUSEHOLD = "019b0e2a-5e6f-7071-8c8d-9e0f1a2b3c4d";

interface FakeSocket {
    join: (room: string) => Promise<void>;
    leave: (room: string) => Promise<void>;
    rooms: Set<string>;
}

/** Every household exists except {@link UNKNOWN_HOUSEHOLD}. */
class FakeHouseholdRoomAccess extends HouseholdRoomAccess {
    public async canJoin(householdId: string): Promise<boolean> {
        return Promise.resolve(householdId !== UNKNOWN_HOUSEHOLD);
    }
}

/** The household store is unreachable. */
class UnreachableHouseholdRoomAccess extends HouseholdRoomAccess {
    public async canJoin(): Promise<boolean> {
        return Promise.reject(new Error("connection lost"));
    }
}

function createSocket(): FakeSocket {
    const rooms = new Set<string>(["socket-id"]);
    return {
        join: async (room): Promise<void> => {
            rooms.add(room);
            return Promise.resolve();
        },
        leave: async (room): Promise<void> => {
            rooms.delete(room);
            return Promise.resolve();
        },
        rooms
    };
}

describe("RealtimeGateway", () => {
    let gateway: RealtimeGateway;
    let socket: FakeSocket;

    beforeEach(() => {
        gateway = new RealtimeGateway(new FakeHouseholdRoomAccess());
        socket = createSocket();
    });

    it("joins the app room on connection", async () => {
        expect.hasAssertions();

        await gateway.handleConnection(socket as unknown as Socket);

        expect(socket.rooms.has("app")).toBe(true);
    });

    it("joins the room of a valid household", async () => {
        expect.hasAssertions();

        await expect(
            gateway.joinHousehold(socket as unknown as Socket, { householdId: HOUSEHOLD_A })
        ).resolves.toStrictEqual({ householdId: HOUSEHOLD_A, joined: true });
        expect(socket.rooms.has(`household:${HOUSEHOLD_A}`)).toBe(true);
    });

    it("leaves the previous household room, and keeps the app room", async () => {
        expect.hasAssertions();

        await gateway.handleConnection(socket as unknown as Socket);
        await gateway.joinHousehold(socket as unknown as Socket, { householdId: HOUSEHOLD_A });
        await gateway.joinHousehold(socket as unknown as Socket, { householdId: HOUSEHOLD_B });

        expect([...socket.rooms]).toStrictEqual(["socket-id", "app", `household:${HOUSEHOLD_B}`]);
    });

    it.each([
        ["a non-UUID id", { householdId: "1" }],
        ["a UUID v4", { householdId: "8f14e45f-ceea-467a-9b3e-6a1b2c3d4e5f" }],
        ["a missing id", {}],
        ["no payload", undefined]
    ])("rejects %s without joining any room", async (_label, payload) => {
        expect.hasAssertions();

        const response = await gateway.joinHousehold(socket as unknown as Socket, payload);

        expect(response).toMatchObject({ joined: false });
        expect(response).toHaveProperty("issues.0.code");
        expect([...socket.rooms]).toStrictEqual(["socket-id"]);
    });

    it("refuses an unknown household, and stays in the household followed before", async () => {
        expect.hasAssertions();

        await gateway.joinHousehold(socket as unknown as Socket, { householdId: HOUSEHOLD_A });

        await expect(
            gateway.joinHousehold(socket as unknown as Socket, { householdId: UNKNOWN_HOUSEHOLD })
        ).resolves.toStrictEqual({
            issues: [{ code: "NOT_FOUND", message: "The household does not exist", path: ["householdId"] }],
            joined: false
        });
        expect([...socket.rooms]).toStrictEqual(["socket-id", `household:${HOUSEHOLD_A}`]);
    });

    it("refuses the join, without throwing, when the household cannot be checked", async () => {
        expect.hasAssertions();

        const logError = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
        const failing = new RealtimeGateway(new UnreachableHouseholdRoomAccess());

        await expect(
            failing.joinHousehold(socket as unknown as Socket, { householdId: HOUSEHOLD_A })
        ).resolves.toMatchObject({ issues: [{ code: "JOIN_FAILED", path: ["householdId"] }], joined: false });
        expect([...socket.rooms]).toStrictEqual(["socket-id"]);
        expect(logError).toHaveBeenCalledTimes(1);

        logError.mockRestore();
    });

    it("broadcasts an event to a room", () => {
        expect.hasAssertions();

        const emit = vi.fn<(message: string, event: RealtimeEvent) => void>();
        const to = vi.fn<(room: string) => { emit: typeof emit }>(() => ({ emit }));
        Object.assign(gateway, { server: { to } as unknown as Server });
        const event: RealtimeEvent = { action: "updated", entity: "setting", id: "app" };

        gateway.broadcast("app", event);

        expect(to).toHaveBeenCalledWith("app");
        expect(emit).toHaveBeenCalledWith("realtime:event", event);
    });
});
