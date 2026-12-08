import { describe, expect, it } from "vitest";

import {
    ALEX_ID,
    GROCERIES_LINE_ID,
    groceriesLineFixture,
    RENT_LINE_ID,
    rentLineFixture,
    resourcesFixture,
    SAM_ID,
    SALARY_ID,
    WAGES_ID
} from "../../shared/testing/monthly-budget-state.mock";
import { hasMissingLines, reconcileStoredLines, templateView } from "./template-view";

const NEW_LINE_ID = "019b0e2a-2b3c-7d4e-8f5a-6b7c8d9e0f1a";
const NEW_PARTICIPANT_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2c";

describe("reconcileStoredLines", () => {
    it("adds a line for an expense without one, in template order, and says which", () => {
        expect.hasAssertions();

        const { added, lines } = reconcileStoredLines([groceriesLineFixture()], resourcesFixture(), () => NEW_LINE_ID);

        expect(lines.map((line) => line.id)).toStrictEqual([NEW_LINE_ID, GROCERIES_LINE_ID]);
        expect(added).toStrictEqual([
            {
                contributions: [
                    { amountCents: 0, incomeId: SALARY_ID, occurrenceIndex: 0 },
                    { amountCents: 0, incomeId: WAGES_ID, occurrenceIndex: 0 },
                    { amountCents: 0, incomeId: WAGES_ID, occurrenceIndex: 1 }
                ],
                expenseId: rentLineFixture().expenseId,
                expenseKind: "fixed",
                id: NEW_LINE_ID,
                shares: [
                    { amountCents: 0, participantId: ALEX_ID },
                    { amountCents: 0, participantId: SAM_ID }
                ]
            }
        ]);
    });

    it("gives a new participant a share of 0 and drops a removed income's contributions, without new lines", () => {
        expect.hasAssertions();

        const resources = resourcesFixture({
            incomes: resourcesFixture().incomes.filter((income) => income.id === SALARY_ID),
            participants: [...resourcesFixture().participants, { id: NEW_PARTICIPANT_ID, name: "Kim", sortOrder: 2 }]
        });

        const { added, lines } = reconcileStoredLines([rentLineFixture(), groceriesLineFixture()], resources, () => {
            throw new Error("no line to add");
        });

        expect(added).toStrictEqual([]);
        expect(lines[0]?.shares).toStrictEqual([
            { amountCents: 80_000, participantId: ALEX_ID },
            { amountCents: 40_000, participantId: SAM_ID },
            { amountCents: 0, participantId: NEW_PARTICIPANT_ID }
        ]);
        expect(lines[0]?.contributions).toStrictEqual([
            { amountCents: 80_000, incomeId: SALARY_ID, occurrenceIndex: 0 }
        ]);
    });
});

describe("templateView", () => {
    it("drops the line of a deleted expense and adds none for an expense without a line", () => {
        expect.hasAssertions();

        const resources = resourcesFixture({ variableExpenses: [] });

        expect(templateView([groceriesLineFixture()], resources)).toStrictEqual([]);
    });

    it("keeps the stored lines in template order: fixed by due day, then variable", () => {
        expect.hasAssertions();
        expect(
            templateView([groceriesLineFixture(), rentLineFixture()], resourcesFixture()).map((line) => line.id)
        ).toStrictEqual([RENT_LINE_ID, GROCERIES_LINE_ID]);
    });
});

describe("hasMissingLines", () => {
    it("tells whether an expense has no stored line", () => {
        expect.hasAssertions();
        expect(hasMissingLines([rentLineFixture()], resourcesFixture())).toBe(true);
        expect(hasMissingLines([rentLineFixture(), groceriesLineFixture()], resourcesFixture())).toBe(false);
        expect(hasMissingLines([rentLineFixture()], resourcesFixture({ variableExpenses: [] }))).toBe(false);
    });
});
