import type { Account as AccountResponse } from "@buddy/contracts";

import type { Account } from "../../domain/account.domain";

export function toAccountResponse(account: Account): AccountResponse {
    return {
        householdId: account.householdId,
        id: account.id,
        name: account.name,
        note: account.note
    };
}
