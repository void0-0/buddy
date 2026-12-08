import type { RealtimeEvent } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { DatabaseTransactions } from "../common/transactions/database-transactions";
import { RealtimeEventPublisher } from "./realtime-event-publisher";
import { REALTIME_DOMAIN_EVENT } from "./realtime.constants";

/** {@link RealtimeEventPublisher} adapter emitting on the in-process event bus, read by `RealtimeBridge`. */
@Injectable()
export class EventEmitterRealtimeEventPublisher extends RealtimeEventPublisher {
    constructor(private readonly eventEmitter: EventEmitter2) {
        super();
    }

    public publish(event: RealtimeEvent, transaction?: DatabaseTransactions): void {
        if (isDefined(transaction)) {
            transaction.afterCommit(() => {
                this.eventEmitter.emit(REALTIME_DOMAIN_EVENT, event);
            });
            return;
        }

        this.eventEmitter.emit(REALTIME_DOMAIN_EVENT, event);
    }
}
