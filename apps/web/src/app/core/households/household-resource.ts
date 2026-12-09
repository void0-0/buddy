import { inject, resource } from "@angular/core";
import type { ResourceRef } from "@angular/core";
import { Api } from "@buddy/api-client";

import { HouseholdContextService } from "./household-context.service";

/**
 * A resource of the current household: loaded with its id, loaded again when another household becomes current, and
 * idle while there is none. Call it in an injection context (a page field initializer).
 */
export function householdResource<T>(load: (api: Api, householdId: string) => Promise<T>): ResourceRef<T | undefined> {
    const households = inject(HouseholdContextService);
    const api = inject(Api);
    return resource({
        loader: async ({ params }) => load(api, params),
        params: () => households.current()?.id
    });
}
