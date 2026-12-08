import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { VariableExpense } from "../../../domain/variable-expense.domain";
import { ACCOUNT_ID, HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, variableExpenseFixture } from "../../../testing/expense.mock";
import type { SequelizeVariableExpense } from "../models/variable-expense.model";
import { sequelizeToVariableExpenseDomain } from "./sequelize-to-variable-expense-domain.mapper";

const DEFAULTS: Partial<SequelizeVariableExpense> = {
    accountId: ACCOUNT_ID,
    amountCents: 60_000,
    dueDay: null,
    householdId: HOUSEHOLD_ID,
    id: VARIABLE_EXPENSE_ID,
    name: "Groceries"
};

function row(values: Partial<SequelizeVariableExpense>): SequelizeVariableExpense {
    const merged: Partial<SequelizeVariableExpense> = { ...DEFAULTS, ...values };
    return merged as SequelizeVariableExpense;
}

describe("sequelizeToVariableExpenseDomain", () => {
    it("maps a variable expense row without due day", () => {
        expect.hasAssertions();

        const expense = sequelizeToVariableExpenseDomain(row({}));

        expect(expense).toBeInstanceOf(VariableExpense);
        expect(expense).toStrictEqual(variableExpenseFixture());
    });

    it("keeps the due day", () => {
        expect.hasAssertions();
        expect(sequelizeToVariableExpenseDomain(row({ dueDay: { day: 15, kind: "day" } })).dueDay).toStrictEqual({
            day: 15,
            kind: "day"
        });
    });

    it.each([
        ["an unknown kind", { kind: "first" }],
        ["a day out of range", { day: 32, kind: "day" }],
        ["a string", "last"]
    ])("throws on a due day with %s", (_label, dueDay) => {
        expect.hasAssertions();
        expect(() => sequelizeToVariableExpenseDomain(row({ dueDay }))).toThrow(UnableToTransformToDomainException);
    });

    it("throws when a required column is missing", () => {
        expect.hasAssertions();
        expect(() => sequelizeToVariableExpenseDomain(row({ accountId: undefined }))).toThrow(
            UnableToTransformToDomainException
        );
    });
});
