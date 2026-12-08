import { MessageBody, SubscribeMessage, WebSocketGateway } from "@nestjs/websockets";
import type { WsResponse } from "@nestjs/websockets";

/** Socket.io entry point of the API, served under `/api/ws`. Household rooms and domain events come later. */
@WebSocketGateway({ path: "/api/ws" })
export class RealtimeGateway {
    @SubscribeMessage("ping")
    public ping(@MessageBody() payload: unknown): WsResponse<unknown> {
        return { data: payload, event: "pong" };
    }
}
