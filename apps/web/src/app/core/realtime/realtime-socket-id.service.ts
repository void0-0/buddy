import { Service, signal } from "@angular/core";

/**
 * The socket.io id of this tab while it is connected, sent with every API request (`realtimeOriginInterceptor`) so
 * the events those requests cause come back tagged with it. Kept apart from `RealtimeService`, which depends on the
 * HTTP client, so the interceptor has no dependency cycle.
 */
@Service()
export class RealtimeSocketId {
    private readonly idState = signal<string | undefined>(undefined);

    public readonly id = this.idState.asReadonly();

    public set(id: string | undefined): void {
        this.idState.set(id);
    }
}
