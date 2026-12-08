import { InjectionToken } from "@angular/core";
import { io } from "socket.io-client";

/** Path of the socket.io endpoint of the API (proxied with WebSocket upgrade by the dev server and `server/serve.ts`). */
export const REALTIME_PATH = "/api/ws";

/** How long the API has to acknowledge a message, in milliseconds. */
export const REALTIME_ACK_TIMEOUT_MS = 5000;

/** The part of a socket.io client the realtime service uses, so specs can drive a fake one. */
export interface RealtimeSocket {
    connect(): void;
    disconnect(): void;
    /** Sends a message and resolves with its acknowledgement; rejects when it does not come in time. */
    emitWithAck(event: string, payload: unknown): Promise<unknown>;
    /** The connection id while connected. */
    id(): string | undefined;
    on(event: string, listener: (payload: unknown) => void): void;
}

/** Creates the (not yet connected) socket of the realtime service. */
export const REALTIME_SOCKET_FACTORY = new InjectionToken<() => RealtimeSocket>("REALTIME_SOCKET_FACTORY", {
    factory: () => () => {
        const socket = io({ autoConnect: false, path: REALTIME_PATH, transports: ["websocket"] });
        return {
            connect: (): void => {
                socket.connect();
            },
            disconnect: (): void => {
                socket.disconnect();
            },
            emitWithAck: async (event: string, payload: unknown): Promise<unknown> =>
                socket.timeout(REALTIME_ACK_TIMEOUT_MS).emitWithAck(event, payload),
            id: (): string | undefined => socket.id,
            on: (event: string, listener: (payload: unknown) => void): void => {
                socket.on(event, listener);
            }
        };
    }
});
