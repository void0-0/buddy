import { householdModuleSettingsParamsSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class HouseholdModuleSettingsParamsDto extends createArkDto(householdModuleSettingsParamsSchema) {}
