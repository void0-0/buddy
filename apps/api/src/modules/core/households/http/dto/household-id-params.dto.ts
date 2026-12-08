import { idParamsSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class HouseholdIdParamsDto extends createArkDto(idParamsSchema) {}
