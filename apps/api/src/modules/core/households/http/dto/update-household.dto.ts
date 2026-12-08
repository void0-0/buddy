import { updateHouseholdRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateHouseholdDto extends createArkDto(updateHouseholdRequestSchema) {}
