import { describe, expect, it } from "vitest";

import { RequestOrigin, RequestOriginMiddleware } from "./request-origin";

const SOCKET_ID = "Ab3_x-9QzLmNoPqRsTuV";

describe("RequestOrigin", () => {
    it("exposes the socket id of the request header for the whole request", async () => {
        expect.hasAssertions();

        const origin = new RequestOrigin();
        const seen = await origin.run({ "x-buddy-socket-id": SOCKET_ID }, async () => {
            await Promise.resolve();
            return origin.socketId();
        });

        expect(seen).toBe(SOCKET_ID);
        expect(origin.socketId()).toBeUndefined();
    });

    it("ignores a missing or invalid header", () => {
        expect.hasAssertions();

        const origin = new RequestOrigin();

        expect(origin.run({}, () => origin.socketId())).toBeUndefined();
        expect(origin.run({ "x-buddy-socket-id": "<script>" }, () => origin.socketId())).toBeUndefined();
        expect(origin.run({ "x-buddy-socket-id": [SOCKET_ID, "other"] }, () => origin.socketId())).toBe(SOCKET_ID);
    });

    it("is applied to each request by the middleware", () => {
        expect.hasAssertions();

        const origin = new RequestOrigin();
        let seen: string | undefined;
        new RequestOriginMiddleware(origin).use({ headers: { "x-buddy-socket-id": SOCKET_ID } }, {}, () => {
            seen = origin.socketId();
        });

        expect(seen).toBe(SOCKET_ID);
    });
});
