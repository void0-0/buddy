import { TZDate } from "@date-fns/tz";
import { describe, expect, it } from "vitest";

import { budgetMonthFixture, GROCERIES_TRANSFER_ID, lineFixture, RENT_TRANSFER_ID } from "../testing/budget-month.mock";
import { budgetMonthLifecycleState, budgetMonthLines } from "./budget-month-lifecycle";

describe("budgetMonthLifecycleState", () => {
    it("lists every line, paycheck by paycheck, and the archived instant", () => {
        expect.hasAssertions();

        const archivedAt = new TZDate(2026, 3, 1, 4, 0, "UTC");

        expect(
            budgetMonthLifecycleState(
                budgetMonthFixture({ archivedAt }, [
                    lineFixture({ paid: true }),
                    lineFixture({ id: GROCERIES_TRANSFER_ID })
                ])
            )
        ).toStrictEqual({
            archivedAt: expect.stringMatching(/^2026-04-01T/u) as string,
            lines: [
                { id: RENT_TRANSFER_ID, paid: true },
                { id: GROCERIES_TRANSFER_ID, paid: false }
            ],
            month: "2026-03"
        });
        expect(budgetMonthLines(budgetMonthFixture()).map((line) => line.id)).toStrictEqual([
            RENT_TRANSFER_ID,
            GROCERIES_TRANSFER_ID
        ]);
    });
});
