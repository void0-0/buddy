/** A WebSocket message as the relay holds it: text, or binary data. */
export type RelayedMessage = ArrayBuffer | Uint8Array | string;

/** Most messages the API may send before the browser side of a proxied WebSocket is open. */
export const MAX_PENDING_MESSAGES = 256;
/** Most bytes those messages may hold. socket.io sends a single open packet in that window. */
export const MAX_PENDING_BYTES = 1024 * 1024;
/**
 * Most bytes queued towards a slow peer (browser or API) before the relay gives up on the connection. The server side
 * enforces it with Bun's `backpressureLimit`; the upstream side checks the client socket's `bufferedAmount`.
 */
export const MAX_BUFFERED_BYTES = 4 * 1024 * 1024;

/** What happened to a message handed to `ServerWebSocket.send`: Bun returns bytes sent, -1 when queued, 0 when dropped. */
export type SendOutcome = "buffered" | "dropped" | "sent";

/**
 * The messages the API sends before the browser side is open, bounded in count and bytes: an API that floods a socket
 * nobody reads yet cannot grow the web server's memory without limit.
 */
export class BoundedMessageQueue {
    private bytes = 0;
    private readonly messages: RelayedMessage[] = [];

    constructor(
        private readonly maxMessages: number = MAX_PENDING_MESSAGES,
        private readonly maxBytes: number = MAX_PENDING_BYTES
    ) {}

    /** Removes and returns every queued message, oldest first. */
    public drain(): RelayedMessage[] {
        this.bytes = 0;
        return this.messages.splice(0);
    }

    /** Queues a message; `false` (and nothing queued) when it would exceed a bound. */
    public push(message: RelayedMessage): boolean {
        const size = messageSize(message);
        if (this.messages.length >= this.maxMessages || this.bytes + size > this.maxBytes) {
            return false;
        }
        this.messages.push(message);
        this.bytes += size;
        return true;
    }
}

/** Size of a message in bytes (UTF-8 for text). */
export function messageSize(message: RelayedMessage): number {
    return typeof message === "string" ? Buffer.byteLength(message, "utf8") : message.byteLength;
}

/** Reads the return value of `ServerWebSocket.send`. */
export function sendOutcome(result: number): SendOutcome {
    if (result > 0) {
        return "sent";
    }
    return result === -1 ? "buffered" : "dropped";
}
