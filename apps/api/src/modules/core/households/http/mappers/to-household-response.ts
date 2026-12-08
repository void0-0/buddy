import type { Household as HouseholdResponse } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";
import { formatISO } from "date-fns";

import type { Household } from "../../domain/household.domain";

export function toHouseholdResponse(household: Household): HouseholdResponse {
    return {
        archivedAt: isDefined(household.archivedAt) ? formatISO(household.archivedAt) : null,
        id: household.id,
        name: household.name
    };
}
