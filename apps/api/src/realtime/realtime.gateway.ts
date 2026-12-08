import {
    REALTIME_EVENT_MESSAGE,
    REALTIME_JOIN_HOUSEHOLD_MESSAGE,
    realtimeJoinHouseholdRequestSchema
} from "@buddy/contracts";
import type { RealtimeEvent, RealtimeJoinHouseholdResponse } from "@buddy/contracts";
import { ConnectedSocket, SubscribeMessage, WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import type { OnGatewayConnection } from "@nestjs/websockets";
import { type } from "arktype";
import { Server, Socket } from "socket.io";

import { toValidationIssues } from "../common/validation/to-validation-issues";
import { APP_ROOM, householdRoom, isHouseholdRoom } from "./realtime-rooms";
import { WsPayload } from "./ws-payload.decorator";

/**
 * socket.io entry point of the API, served under `/api/ws`. Every connection joins the app room; a client follows
 * one household at a time by sending `household:join`.
 */
@WebSocketGateway({ path: "/api/ws" })
export class RealtimeGateway implements OnGatewayConnection<Socket> {
    @WebSocketServer()
    private readonly server!: Server;

    /** Sends an event to every connection in a room. */
    public broadcast(room: string, event: RealtimeEvent): void {
        this.server.to(room).emit(REALTIME_EVENT_MESSAGE, event);
    }

    public async handleConnection(client: Socket): Promise<void> {
        await client.join(APP_ROOM);
    }

    /** Follows a household, leaving the household followed before. The acknowledgement says whether it worked. */
    @SubscribeMessage(REALTIME_JOIN_HOUSEHOLD_MESSAGE)
    public async joinHousehold(
        @ConnectedSocket() client: Socket,
        @WsPayload() payload: unknown
    ): Promise<RealtimeJoinHouseholdResponse> {
        const request = realtimeJoinHouseholdRequestSchema(payload);
        if (request instanceof type.errors) {
            return { issues: toValidationIssues(request), joined: false };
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
