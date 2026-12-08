import { describe, expect, it } from "vitest";

import {
    ALEX_ID,
    GROCERIES_LINE_ID,
    groceriesLineFixture,
    RENT_LINE_ID,
    rentLineFixture,
    resourcesFixture,
    SALARY_ID,
    SAM_ID,
    WAGES_ID
} from "../../shared/testing/monthly-budget-state.mock";
import { applyTemplateUpdate, checkTemplateUpdate, isTemplateUpdateRefused } from "./check-template-update";

const UNKNOWN_ID = "019b0e2a-4d5e-7f60-8b7c-8d9e0f1a2b3d";

const CURRENT = [rentLineFixture(), groceriesLineFixture()];

const GROCERIES_UPDATE = {
    contributions: [
        { amountCents: 40_000, incomeId: SALARY_ID, occurrenceIndex: 0 },
        { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 0 },
        { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 1 }
    ],
    id: GROCERIES_LINE_ID,
    shares: [
        { amountCents: 40_000, participantId: ALEX_ID },
        { amountCents: 20_000, participantId: SAM_ID }
    ]
};

describe("checkTemplateUpdate", () => {
    it("accepts amounts of known lines, participants and paychecks, even unbalanced", () => {
        expect.hasAssertions();

        const check = checkTemplateUpdate(
            [{ ...GROCERIES_UPDATE, shares: [{ amountCents: 1, participantId: ALEX_ID }] }],
            CURRENT,
            resourcesFixture()
        );

        expect(check).toStrictEqual({ duplicateLineIds: [], errors: [], unknownLineIds: [] });
        expect(isTemplateUpdateRefused(check)).toBe(false);
    });

    it("refuses a line the template does not have, and a line listed twice", () => {
        expect.hasAssertions();

        const check = checkTemplateUpdate(
            [GROCERIES_UPDATE, GROCERIES_UPDATE, { contributions: [], id: UNKNOWN_ID, shares: [] }],
            CURRENT,
            resourcesFixture()
        );

        expect(check.unknownLineIds).toStrictEqual([UNKNOWN_ID]);
        expect(check.duplicateLineIds).toStrictEqual([GROCERIES_LINE_ID]);
        expect(isTemplateUpdateRefused(check)).toBe(true);
    });

    it("refuses unknown participants, incomes and occurrences, and repeated shares or contributions", () => {
        expect.hasAssertions();

        const check = checkTemplateUpdate(
            [
                {
                    contributions: [
                        { amountCents: 0, incomeId: SALARY_ID, occurrenceIndex: 1 },
                        { amountCents: 0, incomeId: UNKNOWN_ID, occurrenceIndex: 0 },
                        { amountCents: 0, incomeId: WAGES_ID, occurrenceIndex: 0 },
                        { amountCents: 0, incomeId: WAGES_ID, occurrenceIndex: 0 }
                    ],
                    id: RENT_LINE_ID,
                    shares: [
                        { amountCents: 0, participantId: UNKNOWN_ID },
                        { amountCents: 0, participantId: ALEX_ID },
                        { amountCents: 0, participantId: ALEX_ID }
                    ]
                }
            ],
            CURRENT,
            resourcesFixture()
        );

        expect(check.errors.map((error) => error.code)).toStrictEqual([
            "TEMPLATE_UNKNOWN_PARTICIPANT",
            "TEMPLATE_DUPLICATE_SHARE",
            "TEMPLATE_UNKNOWN_OCCURRENCE",
            "TEMPLATE_UNKNOWN_INCOME",
            "TEMPLATE_DUPLICATE_CONTRIBUTION"
        ]);
    });
});

describe("applyTemplateUpdate", () => {
    it("replaces the amounts of the listed lines only", () => {
        expect.hasAssertions();

        const lines = applyTemplateUpdate(CURRENT, [GROCERIES_UPDATE]);

        expect(lines[0]).toStrictEqual(rentLineFixture());
        expect(lines[1]).toStrictEqual({ ...groceriesLineFixture(), ...GROCERIES_UPDATE });
    });
});
