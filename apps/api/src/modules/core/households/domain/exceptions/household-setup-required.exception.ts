import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** No household exists yet: household-scoped operations wait for the setup to create the first one. */
export class HouseholdSetupRequiredException extends ConflictDomainException {
    constructor() {
        super(DomainErrorCode.HOUSEHOLD_SETUP_REQUIRED, "No household exists yet: complete the setup first");
    }
}
