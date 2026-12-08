import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Account } from "../../../domain/account.domain";
import { HOUSEHOLD_ID, ACCOUNT_ID, accountFixture } from "../../../testing/account.mock";
import type { SequelizeAccount } from "../models/account.model";
import { sequelizeToAccountDomain } from "./sequelize-to-account-domain.mapper";

function row(values: Partial<SequelizeAccount>): SequelizeAccount {
    return values as SequelizeAccount;
}

describe("sequelizeToAccountDomain", () => {
    it("maps an account row", () => {
        expect.hasAssertions();

        const account = sequelizeToAccountDomain(
            row({ householdId: HOUSEHOLD_ID, id: ACCOUNT_ID, name: "Joint", note: null })
        );

        expect(account).toBeInstanceOf(Account);
        expect(account).toStrictEqual(accountFixture());
    });

    it("keeps the note", () => {
        expect.hasAssertions();

        expect(
            sequelizeToAccountDomain(
                row({ householdId: HOUSEHOLD_ID, id: ACCOUNT_ID, name: "Joint", note: "Main bank" })
            ).note
        ).toBe("Main bank");
    });

    it("throws when a required column is missing", () => {
        expect.hasAssertions();

        expect(() => sequelizeToAccountDomain(row({ householdId: HOUSEHOLD_ID, id: ACCOUNT_ID }))).toThrow(
            UnableToTransformToDomainException
        );
    });
});
