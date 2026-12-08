import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { BudgetMonth } from "../../../domain/budget-month.domain";
import {
    BUDGET_MONTH_ID,
    budgetMonthFixture,
    GENERATED_AT,
    GROCERIES_TRANSFER_ID,
    HOUSEHOLD_ID,
    PAYCHECK_ID,
    RENT_TRANSFER_ID
} from "../../../testing/budget-month.mock";
import type { SequelizeBudgetMonthLine } from "../models/budget-month-line.model";
import type { SequelizeBudgetMonthPaycheck } from "../models/budget-month-paycheck.model";
import type { SequelizeBudgetMonth } from "../models/budget-month.model";
import {
    sequelizeToBudgetMonthDomain,
    sequelizeToBudgetMonthOverview
} from "./sequelize-to-budget-month-domain.mapper";

const OTHER_PAYCHECK_ID = "019b0e2a-a3b4-75c6-81d2-4d5e6f708194";

function lineRow(values: Partial<SequelizeBudgetMonthLine>): SequelizeBudgetMonthLine {
    return row<SequelizeBudgetMonthLine>({
        accountName: "Joint",
        amountCents: 80_000,
        dueDate: "2026-03-01",
        expenseName: "Rent",
        id: RENT_TRANSFER_ID,
        paid: false,
        paidAt: null,
        paycheckId: PAYCHECK_ID,
        sortOrder: 0,
        ...values
    });
}

function monthRow(month = "2026-03"): SequelizeBudgetMonth {
    return row<SequelizeBudgetMonth>({
        archivedAt: null,
        generatedAt: GENERATED_AT,
        householdId: HOUSEHOLD_ID,
        id: BUDGET_MONTH_ID,
        month
    });
}

function paycheckRow(values: Partial<SequelizeBudgetMonthPaycheck> = {}): SequelizeBudgetMonthPaycheck {
    return row<SequelizeBudgetMonthPaycheck>({
        amountCents: 300_000,
        date: "2026-03-01",
        id: PAYCHECK_ID,
        incomeName: "Salary",
        isSurplus: false,
        participantName: "Alex",
        sortOrder: 0,
        ...values
    });
}

/** A row as Sequelize returns it, for the mapper (only the attributes it reads). */
function row<T>(values: Partial<T>): T {
    return values as T;
}

describe("sequelizeToBudgetMonthDomain", () => {
    it("groups the lines under their paycheck", () => {
        expect.hasAssertions();

        const budgetMonth = sequelizeToBudgetMonthDomain({
            budgetMonth: monthRow(),
            lines: [
                lineRow({}),
                lineRow({
                    amountCents: 40_000,
                    dueDate: null,
                    expenseName: "Groceries",
                    id: GROCERIES_TRANSFER_ID,
                    sortOrder: 1
                })
            ],
            paychecks: [
                paycheckRow(),
                paycheckRow({ date: "2026-03-29", id: OTHER_PAYCHECK_ID, isSurplus: true, sortOrder: 1 })
            ]
        });

        expect(budgetMonth).toBeInstanceOf(BudgetMonth);
        expect(budgetMonth.paychecks[0]).toStrictEqual(budgetMonthFixture().paychecks[0]);
        expect(budgetMonth.paychecks[1]).toStrictEqual(
            expect.objectContaining({ id: OTHER_PAYCHECK_ID, isSurplus: true, lines: [] })
        );
    });

    it("refuses an invalid month", () => {
        expect.hasAssertions();
        expect(() =>
            sequelizeToBudgetMonthDomain({ budgetMonth: monthRow("2026-13"), lines: [], paychecks: [] })
        ).toThrow(UnableToTransformToDomainException);
    });

    it("refuses an invalid due date", () => {
        expect.hasAssertions();
        expect(() =>
            sequelizeToBudgetMonthDomain({
                budgetMonth: monthRow(),
                lines: [lineRow({ dueDate: "2026-02-30" })],
                paychecks: [paycheckRow()]
            })
        ).toThrow(UnableToTransformToDomainException);
    });
});

describe("sequelizeToBudgetMonthOverview", () => {
    it("keeps whether each line is paid", () => {
        expect.hasAssertions();
        expect(
            sequelizeToBudgetMonthOverview(monthRow(), [
                lineRow({ paid: true }),
                lineRow({ id: GROCERIES_TRANSFER_ID })
            ])
        ).toStrictEqual(
            expect.objectContaining({
                lines: [
                    { id: RENT_TRANSFER_ID, paid: true },
                    { id: GROCERIES_TRANSFER_ID, paid: false }
                ],
                month: "2026-03"
            })
        );
    });
});
