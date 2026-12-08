import { Global, Module } from "@nestjs/common";
import type { MiddlewareConsumer, NestModule } from "@nestjs/common";

import { EventEmitterRealtimeEventPublisher } from "./event-emitter-realtime-event-publisher";
import { RealtimeBridge } from "./realtime-bridge";
import { RealtimeEventPublisher } from "./realtime-event-publisher";
import { RealtimeGateway } from "./realtime.gateway";
import { RequestOrigin, RequestOriginMiddleware } from "./request-origin";

/** WebSocket gateway and the publisher application services use to push changes to the clients. */
@Global()
@Module({
    providers: [
        RealtimeGateway,
        RealtimeBridge,
        RequestOrigin,
        { provide: RealtimeEventPublisher, useClass: EventEmitterRealtimeEventPublisher }
    ],
    exports: [RealtimeEventPublisher]
})
export class RealtimeModule implements NestModule {
    /** Every HTTP request records its origin socket, so the events it causes carry it. */
    public configure(consumer: MiddlewareConsumer): void {
        consumer.apply(RequestOriginMiddleware).forRoutes("{*splat}");
    }
}
