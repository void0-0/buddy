import { createHouseholdRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class CreateHouseholdDto extends createArkDto(createHouseholdRequestSchema) {}
