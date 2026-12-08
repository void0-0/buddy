import { inject } from "@angular/core";
import { Router } from "@angular/router";
import type { CanActivateFn, UrlTree } from "@angular/router";

import { API_UNAVAILABLE_PATH } from "../api-unavailable/api-unavailable-path";
import { HouseholdContextService } from "../households/household-context.service";
import { SETUP_PATH } from "./setup-path";
import { SetupStatusService } from "./setup-status.service";

/**
 * Guards the whole shell: while no household exists every page redirects to `/setup`; otherwise the households are
 * loaded before the page opens, so it always has a current household. When the API cannot be reached, the page leads
 * to the "API unavailable" page, which retries the same URL.
 */
export const setupGuard: CanActivateFn = async (_route, state) => {
    // Every inject() runs before the first await: the injection context does not survive it.
    const router = inject(Router);
    const setupStatus = inject(SetupStatusService);
    const households = inject(HouseholdContextService);
    try {
        if (await setupStatus.isSetupRequired()) {
            return router.createUrlTree([`/${SETUP_PATH}`]);
        }
        await households.ensureLoaded();
        return true;
    } catch {
        return unavailable(router, state.url);
    }
};

/** Guards `/setup`: once a household exists, the setup page sends back to the app. */
export const setupPageGuard: CanActivateFn = async (_route, state) => {
    const router = inject(Router);
    const setupStatus = inject(SetupStatusService);
    try {
        if (await setupStatus.isSetupRequired()) {
            return true;
        }
        return router.createUrlTree(["/"]);
    } catch {
        return unavailable(router, state.url);
    }
};

function unavailable(router: Router, returnUrl: string): UrlTree {
    return router.createUrlTree([`/${API_UNAVAILABLE_PATH}`], { queryParams: { returnUrl } });
}
