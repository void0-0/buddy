import { isDefined } from "@recursyve/nice-ts-utils";
import { stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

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
import { loadServeEnv } from "./serve-env";
import type { ServeEnv } from "./serve-env";
import { cacheControlFor, resolveStaticPath, REVALIDATE_CACHE_CONTROL, shouldServeIndex } from "./static-files";
import { CLOSE_INTERNAL_ERROR, CLOSE_TRY_AGAIN_LATER, relayCloseCode } from "./websocket-close";
import { BoundedMessageQueue, MAX_BUFFERED_BYTES, sendOutcome } from "./websocket-relay";
import type { RelayedMessage } from "./websocket-relay";

/** How long a WebSocket handshake waits for the API before answering 502. */
const UPSTREAM_CONNECT_TIMEOUT_MS = 10_000;
/**
 * How long an HTTP call to the API may take before answering 504. socket.io long-polling holds a GET open until its
 * next ping (25 s by default), so the limit stays well above it.
 */
const UPSTREAM_REQUEST_TIMEOUT_MS = 60_000;
/**
 * Largest request body accepted (Bun answers 413 above it). The largest real request, a whole template `PUT`, weighs
 * tens of kilobytes, and the API's own JSON body limit (Express default) is 100 kB.
 */
const MAX_REQUEST_BODY_BYTES = 1024 * 1024;
/** Liveness of the web server itself (it does not call the API; `/api/health` does). */
const HEALTH_PATH = "/healthz";

/** One proxied WebSocket: the upstream connection, and what it sent before the browser side was open. */
interface SocketRelay {
    client: Bun.ServerWebSocket<SocketRelay> | undefined;
    readonly pendingForClient: BoundedMessageQueue;
    readonly upstream: WebSocket;
}

/** Closes both sides of a proxied WebSocket with the same code. */
function closeRelay(relay: SocketRelay, code: number, reason: string): void {
    relay.client?.close(code, reason);
    if (relay.upstream.readyState === WebSocket.OPEN || relay.upstream.readyState === WebSocket.CONNECTING) {
        relay.upstream.close(code, reason);
    }
}

function fileResponse(path: string): Response {
    const relativePath = relative(staticRoot, path).split(sep).join("/");
    return new Response(Bun.file(path), {
        headers: { "cache-control": cacheControlFor(relativePath), "x-content-type-options": "nosniff" }
    });
}

function forwardedFor(request: Request, url: URL, server: Bun.Server<SocketRelay>): ForwardedFor {
    return {
        clientIp: server.requestIP(request)?.address,
        host: request.headers.get("host") ?? url.host,
        protocol: url.protocol === "https:" ? "https" : "http"
    };
}

async function isFile(path: string): Promise<boolean> {
    try {
        return (await stat(path)).isFile();
    } catch {
        return false;
    }
}

function loadEnvOrExit(): ServeEnv {
    try {
        return loadServeEnv(process.env);
    } catch (error) {
        process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
        process.exit(1);
    }
}

async function proxyHttp(request: Request, url: URL, server: Bun.Server<SocketRelay>): Promise<Response> {
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    try {
        const response = await fetch(upstreamUrl(env.API_UPSTREAM, url, "http"), {
            body: hasBody ? await request.arrayBuffer() : undefined,
            // The body is relayed as it is, with its `content-encoding`.
            decompress: false,
            headers: forwardedRequestHeaders(request.headers, forwardedFor(request, url, server), "http"),
            method: request.method,
            redirect: "manual",
            signal: upstreamSignal(request.signal, UPSTREAM_REQUEST_TIMEOUT_MS)
        });
        return new Response(response.body, {
            headers: forwardedResponseHeaders(response.headers),
            status: response.status,
            statusText: response.statusText
        });
    } catch (error) {
        const status = upstreamFailureStatus(error);
        const message = status === 504 ? "The API did not answer in time." : "The API is unreachable.";
        return Response.json({ message, statusCode: status }, { status });
    }
}

/**
 * Opens the upstream WebSocket first, then upgrades the browser connection, so a refused or unreachable API answers
 * the handshake with 502 instead of an open socket that closes at once. What the API sends meanwhile (socket.io's
 * open packet) is kept until the browser side is open.
 */
async function proxyWebSocket(
    request: Request,
    url: URL,
    server: Bun.Server<SocketRelay>
): Promise<Response | undefined> {
    const upstream = new WebSocket(upstreamUrl(env.API_UPSTREAM, url, "websocket"), {
        headers: forwardedRequestHeaders(request.headers, forwardedFor(request, url, server), "websocket")
    });
    upstream.binaryType = "arraybuffer";
    const relay: SocketRelay = { client: undefined, pendingForClient: new BoundedMessageQueue(), upstream };
    upstream.addEventListener("message", (event: MessageEvent<RelayedMessage>) => {
        if (isDefined(relay.client)) {
            sendToClient(relay, relay.client, event.data);
        } else if (!relay.pendingForClient.push(event.data)) {
            closeRelay(relay, CLOSE_TRY_AGAIN_LATER, "Too many messages before the connection opened.");
        }
    });

    if (!(await waitForOpen(upstream))) {
        upstream.close();
        return new Response("The API is unreachable.", { status: 502 });
    }
    if (server.upgrade(request, { data: relay })) {
        return undefined;
    }
    upstream.close();
    return new Response("Expected a WebSocket handshake.", { status: 400 });
}

/**
 * Sends an API message to the browser. A message Bun had to drop closes both sides (1011). A slow browser is cut off
 * by Bun itself once `MAX_BUFFERED_BYTES` are queued (`backpressureLimit`, `closeOnBackpressureLimit`).
 */
function sendToClient(relay: SocketRelay, client: Bun.ServerWebSocket<SocketRelay>, message: RelayedMessage): void {
    if (sendOutcome(client.send(message)) === "dropped") {
        closeRelay(relay, CLOSE_INTERNAL_ERROR, "A message could not be delivered.");
    }
}

async function serveStatic(request: Request, url: URL): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method not allowed.", { headers: { allow: "GET, HEAD" }, status: 405 });
    }
    const path = resolveStaticPath(staticRoot, url.pathname);
    if (isDefined(path) && (await isFile(path))) {
        return fileResponse(path);
    }
    if (shouldServeIndex(request.method, url.pathname)) {
        return fileResponse(indexPath);
    }
    return new Response("Not found.", { headers: { "cache-control": REVALIDATE_CACHE_CONTROL }, status: 404 });
}

async function waitForOpen(socket: WebSocket): Promise<boolean> {
    return new Promise((resolveOpen) => {
        const settle = (opened: boolean): void => {
            clearTimeout(timeout);
            resolveOpen(opened);
        };
        const timeout = setTimeout(() => {
            settle(false);
        }, UPSTREAM_CONNECT_TIMEOUT_MS);
        socket.addEventListener("open", () => {
            settle(true);
        });
        socket.addEventListener("error", () => {
            settle(false);
        });
        socket.addEventListener("close", () => {
            settle(false);
        });
    });
}

/**
 * Production web server: serves the Angular browser build (SPA fallback to `index.html`) and proxies `/api/*` to the
 * API, HTTP and WebSocket alike (socket.io on `/api/ws`, polling and websocket transports), so the browser only ever
 * talks to one origin. Run with `bun run serve` from `apps/web` after `ng build`; the image runs its bundle.
 */
const env = loadEnvOrExit();
const staticRoot = resolve(env.STATIC_ROOT);
const indexPath = join(staticRoot, "index.html");
if (!(await isFile(indexPath))) {
    process.stderr.write(`No index.html in ${staticRoot}: build the web app first, or set STATIC_ROOT.\n`);
    process.exit(1);
}

const server = Bun.serve<SocketRelay>({
    async fetch(request, currentServer): Promise<Response | undefined> {
        const url = new URL(request.url);
        if (url.pathname === HEALTH_PATH) {
            return new Response("ok", { headers: { "cache-control": "no-store" } });
        }
        if (isApiPath(url.pathname)) {
            return isWebSocketUpgrade(request.headers)
                ? proxyWebSocket(request, url, currentServer)
                : proxyHttp(request, url, currentServer);
        }
        return serveStatic(request, url);
    },
    maxRequestBodySize: MAX_REQUEST_BODY_BYTES,
    port: env.PORT,
    websocket: {
        backpressureLimit: MAX_BUFFERED_BYTES,
        close(socket, code, reason): void {
            const { upstream } = socket.data;
            if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) {
                upstream.close(relayCloseCode(code), reason);
            }
        },
        closeOnBackpressureLimit: true,
        message(socket, message): void {
            const relay = socket.data;
            if (relay.upstream.readyState !== WebSocket.OPEN) {
                return;
            }
            // The upstream client socket has no backpressure signal but its queue: a stalled API is cut off.
            if (relay.upstream.bufferedAmount > MAX_BUFFERED_BYTES) {
                closeRelay(relay, CLOSE_TRY_AGAIN_LATER, "The API is not keeping up.");
                return;
            }
            relay.upstream.send(message);
        },
        open(socket): void {
            const relay = socket.data;
            const { upstream } = relay;
            if (upstream.readyState !== WebSocket.OPEN) {
                socket.close(CLOSE_INTERNAL_ERROR, "The API connection closed.");
                return;
            }
            relay.client = socket;
            for (const message of relay.pendingForClient.drain()) {
                sendToClient(relay, socket, message);
            }
            upstream.addEventListener("close", (event) => {
                socket.close(relayCloseCode(event.code), event.reason);
            });
            upstream.addEventListener("error", () => {
                socket.close(CLOSE_INTERNAL_ERROR, "The API connection failed.");
            });
        }
    }
});

process.stdout.write(`Web server listening on port ${server.port}, proxying /api to ${env.API_UPSTREAM}\n`);

// As PID 1 in a container, the process gets no default SIGTERM handling: stop explicitly, closing open sockets.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
        void server.stop(true).then(() => process.exit(0));
    });
}
