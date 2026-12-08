import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "./domain.exception";

/**
 * A unit of work kept conflicting with concurrent ones (deadlock, lock wait timeout) after every retry of
 * `DatabaseTransactionsFactory.spawn`. The caller can try again.
 */
export class ConcurrentUpdateException extends ConflictDomainException {
    constructor() {
        super(DomainErrorCode.CONCURRENT_UPDATE, "Concurrent requests conflicted on the same data: try again");
    }
}
