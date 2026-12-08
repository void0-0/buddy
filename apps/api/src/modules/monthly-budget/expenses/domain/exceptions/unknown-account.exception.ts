import { DomainErrorCode } from "@buddy/contracts";

import { RuleViolationDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/**
 * The `accountId` of an expense is not an account of the household (unknown, deleted, or of another household). A
 * rule violation (422) rather than a 404: the resource of the route exists, the request refers to a wrong one.
 */
export class UnknownAccountException extends RuleViolationDomainException {
    constructor() {
        super(DomainErrorCode.UNKNOWN_ACCOUNT, "The account does not exist in this household");
    }
}
