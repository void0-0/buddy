import type { RealtimeEvent } from "@buddy/contracts";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../common/transactions/database-transactions.mock";
import { EventEmitterRealtimeEventPublisher } from "./event-emitter-realtime-event-publisher";
import { REALTIME_DOMAIN_EVENT } from "./realtime.constants";

const event: RealtimeEvent = { action: "updated", entity: "setting", id: "app" };

describe("EventEmitterRealtimeEventPublisher", () => {
    let publisher: EventEmitterRealtimeEventPublisher;
    let eventEmitter: Mocked<EventEmitter2>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(EventEmitterRealtimeEventPublisher).compile();
        publisher = unit;
        eventEmitter = unitRef.get(EventEmitter2);
    });

    it("emits right away outside a transaction", () => {
        expect.hasAssertions();

        publisher.publish(event);

        expect(eventEmitter.emit).toHaveBeenCalledWith(REALTIME_DOMAIN_EVENT, event);
    });

    it("waits for the commit inside a transaction", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();
        publisher.publish(event, transaction);

        expect(eventEmitter.emit).not.toHaveBeenCalled();

        await transaction.commit();

        expect(eventEmitter.emit).toHaveBeenCalledWith(REALTIME_DOMAIN_EVENT, event);
    });

    it("never emits when the transaction is rolled back", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();
        publisher.publish(event, transaction);
        await transaction.rollback();

        expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
});
