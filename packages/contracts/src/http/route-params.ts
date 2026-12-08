import { type } from "arktype";

import { entityIdSchema } from "../primitives/entity-id.js";
import { monthSchema } from "../primitives/month.js";
import { settingScopeSchema } from "../settings/setting-scope.js";

/** `/api/households/:id` params. */
export const idParamsSchema = type({ "+": "delete", id: entityIdSchema });

export type IdParams = typeof idParamsSchema.infer;

/** `/api/households/:householdId/...` params. */
export const householdParamsSchema = type({ "+": "delete", householdId: entityIdSchema });

export type HouseholdParams = typeof householdParamsSchema.infer;

/** `/api/households/:householdId/<resource>/:id` params. */
export const householdResourceParamsSchema = type({ "+": "delete", householdId: entityIdSchema, id: entityIdSchema });

export type HouseholdResourceParams = typeof householdResourceParamsSchema.infer;

/** `/api/households/:householdId/monthly-budget/months/:month` params. */
export const budgetMonthParamsSchema = type({ "+": "delete", householdId: entityIdSchema, month: monthSchema });

export type BudgetMonthParams = typeof budgetMonthParamsSchema.infer;

/** `/api/households/:householdId/monthly-budget/months/:month/lines/:id` params. */
export const budgetMonthLineParamsSchema = type({
    "+": "delete",
    householdId: entityIdSchema,
    id: entityIdSchema,
    month: monthSchema
});

export type BudgetMonthLineParams = typeof budgetMonthLineParamsSchema.infer;

/** `/api/settings/:scope` params. */
export const settingsScopeParamsSchema = type({ "+": "delete", scope: settingScopeSchema });

export type SettingsScopeParams = typeof settingsScopeParamsSchema.infer;
