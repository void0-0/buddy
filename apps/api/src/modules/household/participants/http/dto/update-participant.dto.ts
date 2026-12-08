import { updateParticipantRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateParticipantDto extends createArkDto(updateParticipantRequestSchema) {}
