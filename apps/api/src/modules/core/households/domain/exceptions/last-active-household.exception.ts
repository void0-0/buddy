import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** Once set up, the instance always keeps at least one active (non-archived) household. */
export class LastActiveHouseholdException extends ConflictDomainException {
    constructor() {
        super(DomainErrorCode.LAST_ACTIVE_HOUSEHOLD, "At least one household must stay active");
    }
}
