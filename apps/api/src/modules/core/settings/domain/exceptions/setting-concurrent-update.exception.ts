import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** A concurrent request stored the same setting first: the caller reloads the settings and tries again. */
export class SettingConcurrentUpdateException extends ConflictDomainException {
    constructor() {
        super(
            DomainErrorCode.SETTING_CONCURRENT_UPDATE,
            "Another request changed the same setting at the same time: reload the settings and try again"
        );
    }
}
