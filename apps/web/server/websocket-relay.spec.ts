import { describe, expect, it } from "vitest";

import { BoundedMessageQueue, messageSize, sendOutcome } from "./websocket-relay";

describe("messageSize", () => {
    it("counts UTF-8 bytes of text and the length of binary data", () => {
        expect.hasAssertions();
        expect(messageSize("40")).toBe(2);
        expect(messageSize("é")).toBe(2);
        expect(messageSize(new Uint8Array(5))).toBe(5);
        expect(messageSize(new ArrayBuffer(7))).toBe(7);
    });
});

describe("sendOutcome", () => {
    it.each([
        [12, "sent"],
        [-1, "buffered"],
        [0, "dropped"]
    ])("reads %i as %s", (result, outcome) => {
        expect.hasAssertions();
        expect(sendOutcome(result)).toBe(outcome);
    });
});

describe("bounded message queue", () => {
    it("drains the queued messages oldest first, then starts empty", () => {
        expect.hasAssertions();

        const queue = new BoundedMessageQueue(3, 100);
        queue.push("a");
        queue.push("b");

        expect(queue.drain()).toStrictEqual(["a", "b"]);
        expect(queue.drain()).toStrictEqual([]);
    });

    it("refuses a message beyond the message bound", () => {
        expect.hasAssertions();

        const queue = new BoundedMessageQueue(2, 100);

        expect([queue.push("a"), queue.push("b"), queue.push("c")]).toStrictEqual([true, true, false]);
        expect(queue.drain()).toStrictEqual(["a", "b"]);
    });

    it("refuses a message beyond the byte bound, and frees the bytes once drained", () => {
        expect.hasAssertions();

        const queue = new BoundedMessageQueue(10, 4);

        expect([queue.push("abc"), queue.push("de"), queue.push("d")]).toStrictEqual([true, false, true]);
        expect(queue.drain()).toStrictEqual(["abc", "d"]);
        expect(queue.push("abcd")).toBe(true);
    });
});
