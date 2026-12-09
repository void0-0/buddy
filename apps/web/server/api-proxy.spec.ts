import { REALTIME_ORIGIN_HEADER } from "@buddy/contracts";
import { describe, expect, it } from "vitest";

import {
    forwardedRequestHeaders,
    forwardedResponseHeaders,
    isApiPath,
    isWebSocketUpgrade,
    upstreamFailureStatus,
    upstreamSignal,
    upstreamUrl
} from "./api-proxy";
import type { ForwardedFor } from "./api-proxy";

const FORWARDED: ForwardedFor = { clientIp: "192.168.1.20", host: "buddy.lan:8080", protocol: "http" };
const WEBSOCKET_REQUEST = new URL("http://buddy.lan/api/ws/?EIO=4&transport=websocket");

describe("isApiPath", () => {
    it.each([["/api"], ["/api/"], ["/api/health"], ["/api/ws/"], ["/api/households/1/monthly-budget/incomes"]])(
        "routes %s to the API",
        (pathname) => {
            expect.hasAssertions();
            expect(isApiPath(pathname)).toBe(true);
        }
    );

    it.each([["/"], ["/apis"], ["/api-docs"], ["/setup"], ["/i18n/en.json"]])("serves %s itself", (pathname) => {
        expect.hasAssertions();
        expect(isApiPath(pathname)).toBe(false);
    });
});

describe("isWebSocketUpgrade", () => {
    it("recognizes a WebSocket handshake, whatever the case", () => {
        expect.hasAssertions();
        expect(isWebSocketUpgrade(new Headers({ upgrade: "WebSocket" }))).toBe(true);
        expect(isWebSocketUpgrade(new Headers({ upgrade: "h2c" }))).toBe(false);
        expect(isWebSocketUpgrade(new Headers())).toBe(false);
    });
});

describe("upstreamUrl", () => {
    it("keeps the path and the query on the upstream origin", () => {
        expect.hasAssertions();
        expect(
            upstreamUrl("http://api:3000", new URL("http://buddy.lan/api/ws/?EIO=4&transport=polling"), "http")
        ).toBe("http://api:3000/api/ws/?EIO=4&transport=polling");
    });

    it("switches to ws: and wss: for a WebSocket", () => {
        expect.hasAssertions();
        expect(upstreamUrl("http://api:3000", WEBSOCKET_REQUEST, "websocket")).toBe(
            "ws://api:3000/api/ws/?EIO=4&transport=websocket"
        );
        expect(upstreamUrl("https://api.lan", WEBSOCKET_REQUEST, "websocket")).toBe(
            "wss://api.lan/api/ws/?EIO=4&transport=websocket"
        );
    });

    it("never leaves the upstream origin", () => {
        expect.hasAssertions();
        expect(upstreamUrl("http://api:3000", new URL("http://buddy.lan//evil.example/api"), "http")).toBe(
            "http://api:3000//evil.example/api"
        );
    });
});

describe("forwardedRequestHeaders", () => {
    it("forwards the end-to-end headers, the realtime origin header included", () => {
        expect.hasAssertions();

        const headers = forwardedRequestHeaders(
            new Headers({
                accept: "application/json",
                "content-type": "application/json",
                cookie: "a=b",
                [REALTIME_ORIGIN_HEADER]: "socket-1"
            }),
            FORWARDED,
            "http"
        );

        expect(Object.fromEntries(headers)).toStrictEqual({
            accept: "application/json",
            "content-type": "application/json",
            cookie: "a=b",
            [REALTIME_ORIGIN_HEADER]: "socket-1",
            "x-forwarded-for": "192.168.1.20",
            "x-forwarded-host": "buddy.lan:8080",
            "x-forwarded-proto": "http"
        });
    });

    it("drops the hop-by-hop headers and those named by Connection", () => {
        expect.hasAssertions();

        const headers = forwardedRequestHeaders(
            new Headers({
                connection: "keep-alive, x-hop",
                host: "buddy.lan:8080",
                "keep-alive": "timeout=5",
                "proxy-authorization": "Basic Zm9v",
                te: "trailers",
                "x-hop": "1"
            }),
            FORWARDED,
            "http"
        );

        expect([...headers.keys()].sort()).toStrictEqual(["x-forwarded-for", "x-forwarded-host", "x-forwarded-proto"]);
    });

    it("replaces the forwarding headers a client sends with what the edge saw", () => {
        expect.hasAssertions();

        const headers = forwardedRequestHeaders(
            new Headers({
                forwarded: "for=10.0.0.1;proto=https",
                "x-forwarded-for": "10.0.0.1",
                "x-forwarded-host": "buddy.example",
                "x-forwarded-proto": "https"
            }),
            FORWARDED,
            "http"
        );

        expect(Object.fromEntries(headers)).toStrictEqual({
            "x-forwarded-for": "192.168.1.20",
            "x-forwarded-host": "buddy.lan:8080",
            "x-forwarded-proto": "http"
        });
    });

    it("drops a client x-forwarded-for when the client address is unknown", () => {
        expect.hasAssertions();

        const headers = forwardedRequestHeaders(
            new Headers({ "x-forwarded-for": "10.0.0.1" }),
            { ...FORWARDED, clientIp: undefined },
            "http"
        );

        expect(headers.has("x-forwarded-for")).toBe(false);
    });

    it("drops the handshake headers of a WebSocket, keeping the others", () => {
        expect.hasAssertions();

        const headers = forwardedRequestHeaders(
            new Headers({
                connection: "Upgrade",
                origin: "http://buddy.lan:8080",
                "sec-websocket-extensions": "permessage-deflate",
                "sec-websocket-key": "handshake-nonce",
                "sec-websocket-version": "13",
                upgrade: "websocket",
                [REALTIME_ORIGIN_HEADER]: "socket-1"
            }),
            { ...FORWARDED, clientIp: undefined },
            "websocket"
        );

        expect([...headers.keys()].sort()).toStrictEqual([
            "origin",
            REALTIME_ORIGIN_HEADER,
            "x-forwarded-host",
            "x-forwarded-proto"
        ]);
    });
});

describe("forwardedResponseHeaders", () => {
    it("drops the hop-by-hop headers of the upstream response", () => {
        expect.hasAssertions();

        const headers = forwardedResponseHeaders(
            new Headers({
                connection: "keep-alive",
                "content-encoding": "gzip",
                "content-type": "application/json",
                "keep-alive": "timeout=5",
                "transfer-encoding": "chunked"
            })
        );

        expect([...headers.keys()].sort()).toStrictEqual(["content-encoding", "content-type"]);
    });
});

describe("upstreamFailureStatus", () => {
    it("answers 504 to a timeout and 502 to anything else", () => {
        expect.hasAssertions();
        expect(upstreamFailureStatus(new DOMException("The operation timed out.", "TimeoutError"))).toBe(504);
        expect(upstreamFailureStatus(new TypeError("fetch failed"))).toBe(502);
        expect(upstreamFailureStatus(new DOMException("The operation was aborted.", "AbortError"))).toBe(502);
        expect(upstreamFailureStatus("unknown")).toBe(502);
    });
});

describe("upstreamSignal", () => {
    it("aborts with a TimeoutError once the timeout elapses", async () => {
        expect.hasAssertions();

        const signal = upstreamSignal(new AbortController().signal, 5);
        await new Promise((resolve) => {
            signal.addEventListener("abort", resolve);
        });

        expect(upstreamFailureStatus(signal.reason)).toBe(504);
    });

    it("aborts when the browser request is aborted", () => {
        expect.hasAssertions();

        const request = new AbortController();
        const signal = upstreamSignal(request.signal, 60_000);
        request.abort();

        expect(signal.aborted).toBe(true);
        expect(upstreamFailureStatus(signal.reason)).toBe(502);
    });
});
