import { roundingImpact } from "@buddy/budget-core";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../../../../common/transactions/database-transactions.mock";
import { MonthlyBudgetResourcesReader } from "../../shared/application/ports/monthly-budget-resources-reader";
import { TemplateStateReader } from "../../shared/application/ports/template-state-reader";
import {
    ALEX_ID,
    groceriesLineFixture,
    HOUSEHOLD_ID,
    RENT_LINE_ID,
    rentLineFixture,
    resourcesFixture,
    SAM_ID
} from "../../shared/testing/monthly-budget-state.mock";
import { RepositoryMonthlyBudgetStateReader } from "./repository-monthly-budget-state-reader";

const DELETED_EXPENSE_LINE_ID = "019b0e2a-5c6d-7e8f-8a9b-0c1d2e3f4a5b";

describe("RepositoryMonthlyBudgetStateReader", () => {
    let reader: RepositoryMonthlyBudgetStateReader;
    let resources: Mocked<MonthlyBudgetResourcesReader>;
    let templates: Mocked<TemplateStateReader>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(RepositoryMonthlyBudgetStateReader).compile();
        reader = unit;
        resources = unitRef.get(MonthlyBudgetResourcesReader);
        templates = unitRef.get(TemplateStateReader);
        resources.read.mockResolvedValue(resourcesFixture());
    });

    it("joins the resources and the stored template, in step with them, without adding lines", async () => {
        expect.hasAssertions();

        templates.read.mockResolvedValue({
            lines: [
                rentLineFixture({ shares: [{ amountCents: 120_000, participantId: ALEX_ID }] }),
                {
                    contributions: [],
                    expenseId: "019b0e2a-6d7e-7f80-8b9c-1d2e3f4a5b6c",
                    expenseKind: "fixed",
                    id: DELETED_EXPENSE_LINE_ID,
                    shares: []
                }
            ]
        });

        const state = await reader.read(HOUSEHOLD_ID);

        // The groceries expense has no line: it stays without one (TEMPLATE_MISSING_LINE).
        expect(state.template.lines.map((line) => line.id)).toStrictEqual([RENT_LINE_ID]);
        expect(state.template.lines[0]?.shares).toStrictEqual([
            { amountCents: 120_000, participantId: ALEX_ID },
            { amountCents: 0, participantId: SAM_ID }
        ]);
        expect(state.participants).toStrictEqual(resourcesFixture().participants);
    });

    it("reads both in the given transaction", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();
        templates.read.mockResolvedValue({ lines: [] });

        await reader.read(HOUSEHOLD_ID, { transaction });

        expect(resources.read).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
        expect(templates.read).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
    });

    it("lets the rounding impact see the template amounts", async () => {
        expect.hasAssertions();

        templates.read.mockResolvedValue({
            lines: [
                rentLineFixture(),
                groceriesLineFixture({ shares: [{ amountCents: 30_050, participantId: SAM_ID }] })
            ]
        });

        const { changes, templateWillBeInvalid } = roundingImpact(await reader.read(HOUSEHOLD_ID), "dollar");

        expect(templateWillBeInvalid).toBe(true);
        expect(changes).toStrictEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    beforeCents: 30_050,
                    target: { kind: "share", lineId: groceriesLineFixture().id, participantId: SAM_ID }
                })
            ])
        );
    });
});
