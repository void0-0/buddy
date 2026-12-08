import { householdResourceParamsSchema } from "@buddy/contracts";

import { createArkDto } from "../create-ark-dto";

/** `/api/households/:householdId/<resource>/:id` params, for the household-scoped controllers of every module. */
export class HouseholdResourceParamsDto extends createArkDto(householdResourceParamsSchema) {}
