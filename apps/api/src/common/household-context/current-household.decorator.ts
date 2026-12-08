import { createParamDecorator } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { isPropertyDefined } from "@recursyve/nice-ts-utils";

import type { HouseholdContext } from "./household-context";
import type { HouseholdScopedRequest } from "./household-scoped-request";

/** The household of the route, resolved by `HouseholdContextGuard`. */
export function currentHousehold(_data: unknown, context: ExecutionContext): HouseholdContext {
    const request = context.switchToHttp().getRequest<HouseholdScopedRequest>();
    if (!isPropertyDefined(request, "household")) {
        throw new Error("@CurrentHousehold() requires the HouseholdContextGuard on the route");
    }
    return request.household;
}

/**
 * Handler parameter receiving the {@link HouseholdContext} of a `/api/households/:householdId/...` route, resolved
 * and checked by `HouseholdContextGuard`. A custom decorator: the validation pipe passes it through.
 */
export const CurrentHousehold = createParamDecorator(currentHousehold);
