import { budgetMonthDetailSchema, budgetMonthListResponseSchema } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { transformToDomain } from "../../../../../common/persistence/transform-to-domain";
import { BudgetMonthList, BudgetMonthSummary, BudgetMonthView } from "../../domain/budget-month-views.domain";
import { budgetMonthFixture, lineFixture } from "../../testing/budget-month.mock";
import { toBudgetMonthDetailResponse, toBudgetMonthListResponse } from "./to-budget-month-response";

const PAID_AT = new TZDate(2026, 2, 2, 9, 15, "America/Toronto");

describe("toBudgetMonthDetailResponse", () => {
    it("answers a body the contracts schema accepts, with ISO date-times", () => {
        expect.hasAssertions();

        const response = toBudgetMonthDetailResponse(
            transformToDomain(BudgetMonthView, {
                budgetMonth: budgetMonthFixture({}, [lineFixture({ paid: true, paidAt: PAID_AT })]),
                canRegenerate: false,
                status: "open"
            })
        );

        expect(budgetMonthDetailSchema(response)).not.toBeInstanceOf(type.errors);
        expect(response.paychecks[0]?.lines[0]?.paidAt).toBe("2026-03-02T09:15:00-05:00");
        expect(response.archivedAt).toBeNull();
    });
});

describe("toBudgetMonthListResponse", () => {
    it("answers the summaries and the default month", () => {
        expect.hasAssertions();

        const response = toBudgetMonthListResponse(
            transformToDomain(BudgetMonthList, {
                defaultMonth: "2026-03",
                months: [
                    transformToDomain(BudgetMonthSummary, {
                        archivedAt: null,
                        generatedAt: PAID_AT,
                        id: budgetMonthFixture().id,
                        lineCount: 2,
                        month: "2026-03",
                        paidLineCount: 1,
                        status: "open"
                    })
                ]
            })
        );

        expect(budgetMonthListResponseSchema(response)).not.toBeInstanceOf(type.errors);
        expect(response.defaultMonth).toBe("2026-03");
    });
});
