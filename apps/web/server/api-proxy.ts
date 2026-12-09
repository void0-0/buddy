import { isDefined } from "@recursyve/nice-ts-utils";

/**
 * Hop-by-hop headers (RFC 9110 §7.6.1) describe one connection, never the request: they are not forwarded. `host` is
 * set by the client of the upstream connection.
 */
const HOP_BY_HOP_HEADERS = new Set([
    "connection",
    "host",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "proxy-connection",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade"
]);

/**
 * Forwarding headers a client may send. The web server is the edge: it replaces them with what it saw itself, so a
 * client cannot spoof its address, host or protocol to the API.
 */
const FORWARDING_HEADERS = new Set(["forwarded", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto"]);

/** Prefix of the WebSocket handshake headers: the upstream WebSocket client writes its own. */
const WEBSOCKET_HANDSHAKE_HEADER_PREFIX = "sec-websocket-";

/** What the proxy tells the API about the original request, in the `x-forwarded-*` headers. */
export interface ForwardedFor {
    readonly clientIp: string | undefined;
    readonly host: string;
    readonly protocol: "http" | "https";
}

/**
 * The headers a request is forwarded with: every end-to-end header (cookies, `x-buddy-socket-id`, content type…), minus
 * the hop-by-hop ones and those the `Connection` header names. The client's forwarding headers are replaced by
 * `x-forwarded-for` (when the client address is known), `-host` and `-proto`, from this connection. A WebSocket
 * handshake also drops its `sec-websocket-*` headers.
 */
export function forwardedRequestHeaders(
    headers: Headers,
    forwarded: ForwardedFor,
    kind: "http" | "websocket"
): Headers {
    const connectionTokens = new Set(
        (headers.get("connection") ?? "")
            .split(",")
            .map((token) => token.trim().toLowerCase())
            .filter((token) => token.length > 0)
    );
    const result = new Headers();
    for (const [name, value] of headers) {
        if (HOP_BY_HOP_HEADERS.has(name) || FORWARDING_HEADERS.has(name) || connectionTokens.has(name)) {
            continue;
        }
        if (kind === "websocket" && name.startsWith(WEBSOCKET_HANDSHAKE_HEADER_PREFIX)) {
            continue;
        }
        result.append(name, value);
    }

    if (isDefined(forwarded.clientIp)) {
        result.set("x-forwarded-for", forwarded.clientIp);
    }
    result.set("x-forwarded-host", forwarded.host);
    result.set("x-forwarded-proto", forwarded.protocol);
    return result;
}

/** The headers of an upstream response, minus the hop-by-hop ones. */
export function forwardedResponseHeaders(headers: Headers): Headers {
    const result = new Headers();
    for (const [name, value] of headers) {
        if (!HOP_BY_HOP_HEADERS.has(name)) {
            result.append(name, value);
        }
    }
    return result;
}

/** Whether a request path belongs to the API (`/api` and everything under it, the socket.io path `/api/ws` included). */
export function isApiPath(pathname: string): boolean {
    return pathname === "/api" || pathname.startsWith("/api/");
}

/** Whether a request asks to switch to the WebSocket protocol. */
export function isWebSocketUpgrade(headers: Headers): boolean {
    return headers.get("upgrade")?.toLowerCase() === "websocket";
}

/**
 * The status answering a request whose upstream call failed: 504 when it ran out of time (`AbortSignal.timeout`), 502
 * for anything else (connection refused, DNS failure, reset).
 */
export function upstreamFailureStatus(error: unknown): 502 | 504 {
    return error instanceof Error && error.name === "TimeoutError" ? 504 : 502;
}

/**
 * The signal an upstream call runs under: aborted when the browser goes away (`requestSignal`) or after `timeoutMs`
 * (a `TimeoutError`, answered 504 by {@link upstreamFailureStatus}).
 */
export function upstreamSignal(requestSignal: AbortSignal, timeoutMs: number): AbortSignal {
    return AbortSignal.any([requestSignal, AbortSignal.timeout(timeoutMs)]);
}

/**
 * The URL of a request on the upstream API: same path and query, on the upstream origin (`ws:` / `wss:` for a WebSocket).
 * `upstream` is an origin (no trailing slash). The path is appended, never resolved against it, so a path such as
 * `//host/x` cannot switch the request to another host.
 */
export function upstreamUrl(upstream: string, requestUrl: URL, kind: "http" | "websocket"): string {
    const url = new URL(`${upstream}${requestUrl.pathname}${requestUrl.search}`);
    if (kind === "websocket") {
        url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    }
    return url.toString();
}
