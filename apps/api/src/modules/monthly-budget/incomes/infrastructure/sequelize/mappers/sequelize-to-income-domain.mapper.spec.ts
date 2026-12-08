import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Income } from "../../../domain/income.domain";
import { HOUSEHOLD_ID, INCOME_ID, incomeFixture, PARTICIPANT_ID } from "../../../testing/income.mock";
import type { SequelizeIncome } from "../models/income.model";
import { sequelizeToIncomeDomain } from "./sequelize-to-income-domain.mapper";

const DEFAULTS: Partial<SequelizeIncome> = {
    amountCents: 200_000,
    householdId: HOUSEHOLD_ID,
    id: INCOME_ID,
    name: "Salary",
    participantId: PARTICIPANT_ID,
    schedule: { kind: "first" }
};

function row(values: Partial<SequelizeIncome>): SequelizeIncome {
    const merged: Partial<SequelizeIncome> = { ...DEFAULTS, ...values };
    return merged as SequelizeIncome;
}

describe("sequelizeToIncomeDomain", () => {
    it("maps an income row", () => {
        expect.hasAssertions();

        const income = sequelizeToIncomeDomain(row({}));

        expect(income).toBeInstanceOf(Income);
        expect(income).toStrictEqual(incomeFixture());
    });

    it.each([
        { day: 15, kind: "day" },
        { kind: "middle" },
        { kind: "last" },
        { kind: "nthWeekday", n: 1, weekday: "monday" },
        { kind: "lastWeekday", weekday: "friday" },
        { anchorDate: "2026-01-09", kind: "biweekly" }
    ])("keeps the schedule $kind", (schedule) => {
        expect.hasAssertions();
        expect(sequelizeToIncomeDomain(row({ schedule })).schedule).toStrictEqual(schedule);
    });

    it.each([
        ["an unknown kind", { kind: "weekly" }],
        ["a day out of range", { day: 32, kind: "day" }],
        ["an impossible anchor date", { anchorDate: "2026-02-30", kind: "biweekly" }],
        ["a string", "first"]
    ])("throws on a schedule with %s", (_label, schedule) => {
        expect.hasAssertions();
        expect(() => sequelizeToIncomeDomain(row({ schedule }))).toThrow(UnableToTransformToDomainException);
    });

    it("throws when a required column is missing", () => {
        expect.hasAssertions();

        expect(() => sequelizeToIncomeDomain(row({ participantId: undefined }))).toThrow(
            UnableToTransformToDomainException
        );
    });
});
