import { createParticipantRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class CreateParticipantDto extends createArkDto(createParticipantRequestSchema) {}
