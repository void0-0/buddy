import { DomainErrorCode } from "@buddy/contracts";
import type { AccountInUseResponse, AccountUsage } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/**
 * An account cannot be deleted while expenses still transfer money to it. The body lists those expenses, so the web
 * app can point at them (move them to another account, or delete them, first).
 */
export class AccountInUseException extends ConflictDomainException {
    constructor(public readonly expenses: readonly [AccountUsage, ...AccountUsage[]]) {
        super(
            DomainErrorCode.ACCOUNT_IN_USE,
            `The account is the destination of ${String(expenses.length)} expense(s): change or delete them first`
        );
    }

    public override toResponse(): AccountInUseResponse {
        return { code: DomainErrorCode.ACCOUNT_IN_USE, expenses: [...this.expenses], message: this.message };
    }
}
