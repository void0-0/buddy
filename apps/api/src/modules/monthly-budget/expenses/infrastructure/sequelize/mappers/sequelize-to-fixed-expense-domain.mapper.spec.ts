import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { FixedExpense } from "../../../domain/fixed-expense.domain";
import { ACCOUNT_ID, FIXED_EXPENSE_ID, fixedExpenseFixture, HOUSEHOLD_ID } from "../../../testing/expense.mock";
import type { SequelizeFixedExpense } from "../models/fixed-expense.model";
import { sequelizeToFixedExpenseDomain } from "./sequelize-to-fixed-expense-domain.mapper";

const DEFAULTS: Partial<SequelizeFixedExpense> = {
    accountId: ACCOUNT_ID,
    amountCents: 120_000,
    dueDay: { day: 1, kind: "day" },
    householdId: HOUSEHOLD_ID,
    id: FIXED_EXPENSE_ID,
    name: "Rent"
};

function row(values: Partial<SequelizeFixedExpense>): SequelizeFixedExpense {
    const merged: Partial<SequelizeFixedExpense> = { ...DEFAULTS, ...values };
    return merged as SequelizeFixedExpense;
}

describe("sequelizeToFixedExpenseDomain", () => {
    it("maps a fixed expense row", () => {
        expect.hasAssertions();

        const expense = sequelizeToFixedExpenseDomain(row({}));

        expect(expense).toBeInstanceOf(FixedExpense);
        expect(expense).toStrictEqual(fixedExpenseFixture());
    });

    it("keeps the last day of the month", () => {
        expect.hasAssertions();
        expect(sequelizeToFixedExpenseDomain(row({ dueDay: { kind: "last" } })).dueDay).toStrictEqual({ kind: "last" });
    });

    it.each([
        ["an unknown kind", { kind: "middle" }],
        ["a day out of range", { day: 0, kind: "day" }],
        ["a number", 15]
    ])("throws on a due day with %s", (_label, dueDay) => {
        expect.hasAssertions();
        expect(() => sequelizeToFixedExpenseDomain(row({ dueDay }))).toThrow(UnableToTransformToDomainException);
    });

    it("throws when the due day is missing", () => {
        expect.hasAssertions();
        expect(() => sequelizeToFixedExpenseDomain(row({ dueDay: null }))).toThrow(UnableToTransformToDomainException);
    });
});
