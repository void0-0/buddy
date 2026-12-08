import { REALTIME_ORIGIN_HEADER, realtimeSocketIdSchema } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { NestMiddleware } from "@nestjs/common";
import { type } from "arktype";
import { AsyncLocalStorage } from "node:async_hooks";

/** What a request stores for the realtime events it causes. */
interface RequestOriginStore {
    readonly socketId: string | undefined;
}

/**
 * The socket.io id of the tab that made the current HTTP request (header {@link REALTIME_ORIGIN_HEADER}), kept in an
 * `AsyncLocalStorage` for the whole request, so the realtime publisher can tag the events it causes without every
 * service passing it along. An absent or invalid header gives `undefined`.
 */
@Injectable()
export class RequestOrigin {
    private readonly storage = new AsyncLocalStorage<RequestOriginStore>();

    /** Runs `work` with the origin read from the request headers. */
    public run<T>(headers: Readonly<Record<string, string[] | string | undefined>>, work: () => T): T {
        const header = headers[REALTIME_ORIGIN_HEADER];
        const socketId = realtimeSocketIdSchema(Array.isArray(header) ? header[0] : header);
        return this.storage.run({ socketId: socketId instanceof type.errors ? undefined : socketId }, work);
    }

    /** The origin socket id of the current request, if any. */
    public socketId(): string | undefined {
        return this.storage.getStore()?.socketId;
    }
}

/** Applies {@link RequestOrigin} to every HTTP request. */
@Injectable()
export class RequestOriginMiddleware implements NestMiddleware {
    constructor(private readonly requestOrigin: RequestOrigin) {}

    public use(
        request: { readonly headers: Readonly<Record<string, string[] | string | undefined>> },
        _response: unknown,
        next: () => void
    ): void {
        this.requestOrigin.run(request.headers, next);
    }
}
