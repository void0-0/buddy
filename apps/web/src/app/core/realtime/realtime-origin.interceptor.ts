import type { HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { REALTIME_ORIGIN_HEADER } from "@buddy/contracts";

import { RealtimeSocketId } from "./realtime-socket-id.service";

/** Adds this tab's socket id to every API request, so the realtime events it causes can be recognized as its own. */
export const realtimeOriginInterceptor: HttpInterceptorFn = (request, next) => {
    const socketId = inject(RealtimeSocketId).id();
    if (socketId === undefined || !request.url.startsWith("/api/")) {
        return next(request);
    }
    return next(request.clone({ setHeaders: { [REALTIME_ORIGIN_HEADER]: socketId } }));
};
