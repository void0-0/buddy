import type { HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { DomainErrorCode } from "@buddy/contracts";
import { catchError, throwError } from "rxjs";

import { toApiError } from "../errors/api-error";
import { SETUP_PATH } from "./setup-path";
import { SetupStatusService } from "./setup-status.service";

/**
 * When the API answers 409 `HOUSEHOLD_SETUP_REQUIRED` (every household was deleted elsewhere), forgets the cached
 * setup status and goes to `/setup`. The error still reaches the caller.
 */
export const setupRequiredInterceptor: HttpInterceptorFn = (request, next) => {
    const router = inject(Router);
    const setupStatus = inject(SetupStatusService);
    return next(request).pipe(
        catchError((error: unknown) => {
            const apiError = toApiError(error);
            if (apiError.kind === "domain" && apiError.body.code === DomainErrorCode.HOUSEHOLD_SETUP_REQUIRED) {
                setupStatus.reset();
                void router.navigateByUrl(`/${SETUP_PATH}`);
            }
            return throwError(() => error);
        })
    );
};
