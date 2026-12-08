import type { RealtimeEvent } from "@buddy/contracts";

import type { DatabaseTransactions } from "../common/transactions/database-transactions";

/**
 * Publishes realtime events to the connected clients (port). Application services call it once a change is made;
 * inside a transaction, the event is only sent after the commit.
 */
export abstract class RealtimeEventPublisher {
    public abstract publish(event: RealtimeEvent, transaction?: DatabaseTransactions): void;
}
