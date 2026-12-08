import { householdParamsSchema } from "@buddy/contracts";

import { createArkDto } from "../create-ark-dto";

/** `/api/households/:householdId/...` params, for the household-scoped controllers of every module. */
export class HouseholdParamsDto extends createArkDto(householdParamsSchema) {}
