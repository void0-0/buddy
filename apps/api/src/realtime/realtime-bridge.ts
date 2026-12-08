import { realtimeEventSchema } from "@buddy/contracts";
import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { type } from "arktype";

import { roomOf } from "./realtime-rooms";
import { REALTIME_DOMAIN_EVENT } from "./realtime.constants";
import { RealtimeGateway } from "./realtime.gateway";

/**
 * Forwards the events of the in-process bus to the WebSocket room they concern. An invalid event is logged and
 * dropped, and a failure to send never reaches the publisher (the change is already committed).
 */
@Injectable()
export class RealtimeBridge {
    private readonly logger = new Logger(RealtimeBridge.name);

    constructor(private readonly gateway: RealtimeGateway) {}

    @OnEvent(REALTIME_DOMAIN_EVENT)
    public forward(payload: unknown): void {
        const event = realtimeEventSchema(payload);
        if (event instanceof type.errors) {
            this.logger.error(`Dropped an invalid realtime event: ${event.summary}`);
            return;
        }

        try {
            this.gateway.broadcast(roomOf(event), event);
        } catch (error) {
            this.logger.error("Failed to send a realtime event", error instanceof Error ? error.stack : String(error));
        }
    }
}
