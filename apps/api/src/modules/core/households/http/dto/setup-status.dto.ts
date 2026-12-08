import { setupStatusResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class SetupStatusDto extends createArkResponseDto(setupStatusResponseSchema) {}
