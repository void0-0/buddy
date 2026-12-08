import { Global, Module } from "@nestjs/common";

import { EventEmitterRealtimeEventPublisher } from "./event-emitter-realtime-event-publisher";
import { RealtimeBridge } from "./realtime-bridge";
import { RealtimeEventPublisher } from "./realtime-event-publisher";
import { RealtimeGateway } from "./realtime.gateway";

/** WebSocket gateway and the publisher application services use to push changes to the clients. */
@Global()
@Module({
    providers: [
        RealtimeGateway,
        RealtimeBridge,
        { provide: RealtimeEventPublisher, useClass: EventEmitterRealtimeEventPublisher }
    ],
    exports: [RealtimeEventPublisher]
})
export class RealtimeModule {}
