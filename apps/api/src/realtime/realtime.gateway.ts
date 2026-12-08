import {
    DomainErrorCode,
    REALTIME_EVENT_MESSAGE,
    REALTIME_JOIN_HOUSEHOLD_MESSAGE,
    realtimeJoinHouseholdRequestSchema
} from "@buddy/contracts";
import type { RealtimeEvent, RealtimeJoinHouseholdResponse } from "@buddy/contracts";
import { Logger } from "@nestjs/common";
import { ConnectedSocket, SubscribeMessage, WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import type { OnGatewayConnection } from "@nestjs/websockets";
import { type } from "arktype";
import { Server, Socket } from "socket.io";

import { toValidationIssues } from "../common/validation/to-validation-issues";
import { HouseholdRoomAccess } from "./household-room-access";
import { APP_ROOM, householdRoom, isHouseholdRoom } from "./realtime-rooms";
import { REALTIME_JOIN_FAILED } from "./realtime.constants";
import { WsPayload } from "./ws-payload.decorator";

/**
 * socket.io entry point of the API, served under `/api/ws`. Every connection joins the app room; a client follows
 * one existing household at a time by sending `household:join` (an archived household can be followed: it is
 * consulted read-only).
 */
@WebSocketGateway({ path: "/api/ws" })
export class RealtimeGateway implements OnGatewayConnection<Socket> {
    private readonly logger = new Logger(RealtimeGateway.name);

    @WebSocketServer()
    private readonly server!: Server;

    constructor(private readonly householdRoomAccess: HouseholdRoomAccess) {}

    /** Sends an event to every connection in a room. */
    public broadcast(room: string, event: RealtimeEvent): void {
        this.server.to(room).emit(REALTIME_EVENT_MESSAGE, event);
    }

    public async handleConnection(client: Socket): Promise<void> {
        await client.join(APP_ROOM);
    }

    /**
     * Follows a household, leaving the household followed before. The acknowledgement says whether it worked: an
     * invalid payload or an unknown household is refused, and the rooms stay as they were.
     */
    @SubscribeMessage(REALTIME_JOIN_HOUSEHOLD_MESSAGE)
    public async joinHousehold(
        @ConnectedSocket() client: Socket,
        @WsPayload() payload: unknown
    ): Promise<RealtimeJoinHouseholdResponse> {
        const request = realtimeJoinHouseholdRequestSchema(payload);
        if (request instanceof type.errors) {
            return { issues: toValidationIssues(request), joined: false };
        }

        let canJoin: boolean;
        try {
            canJoin = await this.householdRoomAccess.canJoin(request.householdId);
        } catch (error) {
            this.logger.error(
                "Failed to check a household before joining its room",
                error instanceof Error ? error.stack : String(error)
            );
            return {
                issues: [
                    { code: REALTIME_JOIN_FAILED, message: "The household could not be checked", path: ["householdId"] }
                ],
                joined: false
            };
        }
        if (!canJoin) {
            return {
                issues: [
                    { code: DomainErrorCode.NOT_FOUND, message: "The household does not exist", path: ["householdId"] }
                ],
                joined: false
            };
        }

        const room = householdRoom(request.householdId);
        for (const joined of client.rooms) {
            if (isHouseholdRoom(joined) && joined !== room) {
                await client.leave(joined);
            }
        }
        await client.join(room);

        return { householdId: request.householdId, joined: true };
    }
}
