import { participantSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class ParticipantDto extends createArkResponseDto(participantSchema) {}
