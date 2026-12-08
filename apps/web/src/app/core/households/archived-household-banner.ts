import { effect, inject } from "@angular/core";

import { BannerService } from "../banners/banner.service";
import { apiErrorMessageKey, toApiError } from "../errors/api-error";
import { HouseholdContextService } from "./household-context.service";

/** Id of the banner shown while the current household is archived. */
export const ARCHIVED_HOUSEHOLD_BANNER_ID = "household-archived";

/**
 * Shows a banner while the current household is archived (read-only), with "Unarchive" and "Switch household" (to the
 * first active household); removes it otherwise. Call it once in an injection context (the shell does).
 */
export function watchArchivedHousehold(): void {
    const households = inject(HouseholdContextService);
    const banners = inject(BannerService);
    effect(() => {
        const household = households.current();
        if (household === null || !households.isReadOnly()) {
            banners.remove(ARCHIVED_HOUSEHOLD_BANNER_ID);
            return;
        }
        banners.show({
            actions: [
                {
                    labelKey: "household.archived.unarchive",
                    run: async () =>
                        households.unarchive(household.id).catch((error: unknown) => {
                            banners.show({
                                id: `${ARCHIVED_HOUSEHOLD_BANNER_ID}-error`,
                                messageKey: apiErrorMessageKey(toApiError(error)),
                                tone: "destructive"
                            });
                        })
                },
                {
                    labelKey: "household.archived.switch",
                    run: () => {
                        const firstActive = households.activeHouseholds()[0];
                        if (firstActive !== undefined) {
                            households.select(firstActive.id);
                        }
                    }
                }
            ],
            id: ARCHIVED_HOUSEHOLD_BANNER_ID,
            messageKey: "household.archived.message",
            params: { name: household.name },
            tone: "warning"
        });
    });
}
