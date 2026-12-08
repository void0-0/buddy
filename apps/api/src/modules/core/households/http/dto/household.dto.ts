import { householdSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class HouseholdDto extends createArkResponseDto(householdSchema) {}
