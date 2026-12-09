import { validateTemplate } from "@buddy/budget-core";
import { describe, expect, it } from "vitest";

import { BALANCED_RENT_LINE, EMPTY_GROCERIES_LINE, IDS, templateData } from "../../../testing/monthly-budget-fixtures";
import {
    buildTemplateGrid,
    contributionKey,
    indexTemplateErrors,
    mergeLines,
    monthlyBudgetState,
    occurrenceKey,
    shareKey,
    withContribution,
    withShare
} from "./template-grid";

describe("the template grid", () => {
    it("has a column per planned paycheck, participants in order, the second biweekly paycheck after the first", () => {
        expect.hasAssertions();

        const grid = buildTemplateGrid(templateData(), [BALANCED_RENT_LINE, EMPTY_GROCERIES_LINE]);

        expect(grid.paychecks.map((column) => `${column.incomeName}#${column.occurrenceIndex}`)).toStrictEqual([
            "Salary#0",
            "Pay#0",
            "Pay#1"
        ]);
        expect(grid.paychecks.map((column) => column.allocatedCents)).toStrictEqual([50_000, 25_000, 25_000]);
    });

    it("has a row per line with every participant's share and own paychecks, a missing amount reading 0", () => {
        expect.hasAssertions();

        const [rent, groceries] = buildTemplateGrid(templateData(), [BALANCED_RENT_LINE, EMPTY_GROCERIES_LINE]).lines;

        expect(
            rent?.participants.map((cell) => [cell.participant.name, cell.shareCents, cell.contributedCents])
        ).toStrictEqual([
            ["Alex", 50_000, 50_000],
            ["Sam", 50_000, 50_000]
        ]);
        expect(rent?.participants[1]?.contributions.map((cell) => cell.column.occurrenceIndex)).toStrictEqual([0, 1]);
        expect(groceries?.sharedCents).toBe(0);
        expect(groceries?.accountName).toBe("Joint");
        expect(groceries?.dueDay).toBeNull();
    });

    it("applies edits on top of the saved lines", () => {
        expect.hasAssertions();

        const edited = withContribution(withShare(EMPTY_GROCERIES_LINE, IDS.alex, 40_000), IDS.salary, 0, 40_000);
        const lines = mergeLines([BALANCED_RENT_LINE, EMPTY_GROCERIES_LINE], new Map([[edited.id, edited]]));

        expect(lines[1]?.shares).toStrictEqual([{ amountCents: 40_000, participantId: IDS.alex }]);
        expect(lines[1]?.contributions).toStrictEqual([
            { amountCents: 40_000, incomeId: IDS.salary, occurrenceIndex: 0 }
        ]);
        expect(withShare(BALANCED_RENT_LINE, IDS.alex, 1).shares[0]?.amountCents).toBe(1);
    });

    it("sorts the live validation errors by the cell, line or paycheck they point at", () => {
        expect.hasAssertions();

        const data = templateData();
        const overloaded = withContribution(withShare(EMPTY_GROCERIES_LINE, IDS.alex, 40_050), IDS.salary, 0, 200_000);
        const errors = indexTemplateErrors(
            validateTemplate(monthlyBudgetState(data, [BALANCED_RENT_LINE, overloaded]), "dollar")
        );

        expect(errors.cells.has(shareKey(IDS.groceriesLine, IDS.alex))).toBe(true);
        expect(errors.lines.get(IDS.groceriesLine)?.map((error) => error.code)).toStrictEqual([
            "TEMPLATE_LINE_SHARES_MISMATCH",
            "TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH"
        ]);
        expect(errors.paychecks.has(occurrenceKey(IDS.salary, 0))).toBe(true);
        expect([...errors.invalidLineIds]).toStrictEqual([IDS.groceriesLine]);
        expect(errors.cells.has(contributionKey(IDS.rentLine, IDS.pay, 0))).toBe(false);
    });
});
