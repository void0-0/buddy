import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** An archived household is read-only: only unarchiving it is allowed. */
export class HouseholdArchivedException extends ConflictDomainException {
    constructor() {
        super(DomainErrorCode.HOUSEHOLD_ARCHIVED, "The household is archived: it is read-only until it is unarchived");
    }
}
