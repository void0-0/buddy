import type { RealtimeEvent } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { DatabaseTransactions } from "../common/transactions/database-transactions";
import { RealtimeEventPublisher } from "./realtime-event-publisher";
import { REALTIME_DOMAIN_EVENT } from "./realtime.constants";
import { RequestOrigin } from "./request-origin";

/**
 * {@link RealtimeEventPublisher} adapter emitting on the in-process event bus, read by `RealtimeBridge`. The event is
 * tagged with the origin socket of the current request ({@link RequestOrigin}), read when it is published.
 */
@Injectable()
export class EventEmitterRealtimeEventPublisher extends RealtimeEventPublisher {
    constructor(
        private readonly eventEmitter: EventEmitter2,
        private readonly requestOrigin: RequestOrigin
    ) {
        super();
    }

    public publish(published: RealtimeEvent, transaction?: DatabaseTransactions): void {
        const originSocketId = this.requestOrigin.socketId();
        const event: RealtimeEvent = isDefined(originSocketId) ? { ...published, originSocketId } : published;
        if (isDefined(transaction)) {
            transaction.afterCommit(() => {
                this.eventEmitter.emit(REALTIME_DOMAIN_EVENT, event);
            });
            return;
        }

        this.eventEmitter.emit(REALTIME_DOMAIN_EVENT, event);
    }
}
