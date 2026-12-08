import { transformToDomain } from "../../../../common/persistence/transform-to-domain";
import { Account } from "../domain/account.domain";

export const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

export const ACCOUNT_ID = "019b0e2a-92a3-74b5-80c1-3c4d5e6f7081";

/** An account of the `HOUSEHOLD_ID` household for specs, unless overridden. */
export function accountFixture(overrides: Partial<Account> = {}): Account {
    return transformToDomain(Account, {
        householdId: HOUSEHOLD_ID,
        id: ACCOUNT_ID,
        name: "Joint",
        note: null,
        ...overrides
    });
}
