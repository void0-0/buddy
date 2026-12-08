import { householdParamsSchema, VALIDATION_FAILED } from "@buddy/contracts";
import type { ValidationErrorResponse } from "@buddy/contracts";
import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { type } from "arktype";

import { toValidationIssues } from "../validation/to-validation-issues";
import { HouseholdAccess } from "./household-context";
import { HouseholdContextResolver } from "./household-context-resolver";
import type { HouseholdScopedRequest } from "./household-scoped-request";

/** HTTP methods that only read: allowed on an archived household. */
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Guard of every `/api/households/:householdId/...` route. It resolves the household of the route and makes it
 * available to the handler through `@CurrentHousehold()`. It answers:
 * - 409 `HOUSEHOLD_SETUP_REQUIRED` while no household exists (whatever the id);
 * - 422 when `:householdId` is not an entity id;
 * - 404 when the household does not exist;
 * - 409 `HOUSEHOLD_ARCHIVED` for a write (any method but `GET`, `HEAD`, `OPTIONS`) on an archived household.
 *
 * ```ts
 * @UseGuards(HouseholdContextGuard)
 * @Controller("households/:householdId/participants")
 * ```
 */
@Injectable()
export class HouseholdContextGuard implements CanActivate {
    constructor(private readonly householdContextResolver: HouseholdContextResolver) {}

    public async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<HouseholdScopedRequest>();
        const params = householdParamsSchema({ householdId: request.params.householdId });
        if (params instanceof type.errors) {
            await this.householdContextResolver.assertSetupDone();
            const response: ValidationErrorResponse = {
                code: VALIDATION_FAILED,
                issues: toValidationIssues(params),
                message: `Invalid route parameters: ${params.summary}`
            };
            throw new UnprocessableEntityException(response);
        }

        const access = READ_METHODS.has(request.method.toUpperCase()) ? HouseholdAccess.Read : HouseholdAccess.Write;
        request.household = await this.householdContextResolver.resolve(params.householdId, access);
        return true;
    }
}
