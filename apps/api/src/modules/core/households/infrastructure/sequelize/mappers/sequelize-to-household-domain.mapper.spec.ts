import { TZDate } from "@date-fns/tz";
import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Household } from "../../../domain/household.domain";
import type { SequelizeHousehold } from "../models/household.model";
import { sequelizeToHouseholdDomain } from "./sequelize-to-household-domain.mapper";

const ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

function row(values: Partial<SequelizeHousehold>): SequelizeHousehold {
    return values as SequelizeHousehold;
}

describe("sequelizeToHouseholdDomain", () => {
    it("maps an active household", () => {
        expect.hasAssertions();

        const household = sequelizeToHouseholdDomain(row({ archivedAt: null, id: ID, name: "Home" }));

        expect(household).toBeInstanceOf(Household);
        expect(household).toStrictEqual(Object.assign(new Household(), { archivedAt: null, id: ID, name: "Home" }));
    });

    it("maps an archived household", () => {
        expect.hasAssertions();

        const archivedAt = new TZDate(2026, 11, 1, "America/Toronto");

        expect(sequelizeToHouseholdDomain(row({ archivedAt, id: ID, name: "Home" })).isArchived()).toBe(true);
    });

    it("throws when a required column is missing", () => {
        expect.hasAssertions();

        expect(() => sequelizeToHouseholdDomain(row({ archivedAt: null, id: ID }))).toThrow(
            UnableToTransformToDomainException
        );
    });
});
