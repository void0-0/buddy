import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";
import {
    ALEX_ID,
    GROCERIES_LINE_ID,
    HOUSEHOLD_ID,
    RENT_LINE_ID,
    resourcesFixture,
    SALARY_ID,
    SAM_ID,
    WAGES_ID
} from "../../../shared/testing/monthly-budget-state.mock";
import { templateFixture } from "../../testing/template.mock";
import { TemplateRepository } from "../repositories/template.repository";
import { TemplateRoundingApplier } from "./template-rounding-applier.service";
import { TemplateWriter } from "./template-writer.service";

const EMPTY = { fixedExpenses: [], incomes: [], lines: [], variableExpenses: [] };

const ROUNDED_GROCERIES = {
    contributions: [
        { amountCents: 40_000, incomeId: SALARY_ID, occurrenceIndex: 0 },
        { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 0 },
        { amountCents: 10_000, incomeId: WAGES_ID, occurrenceIndex: 1 }
    ],
    lineId: GROCERIES_LINE_ID,
    shares: [
        { amountCents: 40_000, participantId: ALEX_ID },
        { amountCents: 20_000, participantId: SAM_ID }
    ]
};

describe("TemplateRoundingApplier", () => {
    let applier: TemplateRoundingApplier;
    let repository: Mocked<TemplateRepository>;
    let writer: Mocked<TemplateWriter>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(TemplateRoundingApplier).compile();
        applier = unit;
        repository = unitRef.get(TemplateRepository);
        writer = unitRef.get(TemplateWriter);
        writer.lockForWrite.mockResolvedValue({
            resources: resourcesFixture(),
            storedVersion: 3,
            template: templateFixture()
        });
        writer.toAmounts.mockImplementation((line) => ({
            contributions: line.contributions.map((contribution) => ({ ...contribution, id: "contribution" })),
            shares: line.shares.map((share) => ({ ...share, id: "share" }))
        }));
    });

    it("brings each rewritten line to its new amounts and saves one version", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();
        await applier.apply(HOUSEHOLD_ID, { ...EMPTY, lines: [ROUNDED_GROCERIES] }, transaction);

        expect(writer.lockForWrite).toHaveBeenCalledWith(HOUSEHOLD_ID, transaction);
        expect(repository.syncLineAmounts).toHaveBeenCalledTimes(1);
        expect(repository.syncLineAmounts).toHaveBeenCalledWith(
            HOUSEHOLD_ID,
            GROCERIES_LINE_ID,
            {
                contributions: ROUNDED_GROCERIES.contributions.map((contribution) => ({
                    ...contribution,
                    id: "contribution"
                })),
                shares: ROUNDED_GROCERIES.shares.map((share) => ({ ...share, id: "share" }))
            },
            { transaction }
        );
        expect(writer.saveVersion).toHaveBeenCalledTimes(1);
        expect(writer.saveVersion.mock.calls[0]?.[0].lines.find((line) => line.id === RENT_LINE_ID)).toBeDefined();
    });

    it("leaves the template alone when no line is rewritten", async () => {
        expect.hasAssertions();

        await applier.apply(HOUSEHOLD_ID, EMPTY, new MockDatabaseTransactions());

        expect(writer.lockForWrite).not.toHaveBeenCalled();
        expect(writer.saveVersion).not.toHaveBeenCalled();
    });

    it("registers itself with the appliers at startup", async () => {
        expect.hasAssertions();

        const { unit, unitRef } = await TestBed.solitary(TemplateRoundingApplier).compile();
        unit.onModuleInit();

        expect(unitRef.get(MonthlyBudgetRoundingAppliers).register).toHaveBeenCalledTimes(1);
    });
});
