import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** Another account of the household already has this name (case-insensitive). */
export class AccountNameAlreadyUsedException extends ConflictDomainException {
    constructor() {
        super(DomainErrorCode.NAME_ALREADY_USED, "Another account of the household already has this name");
    }
}
