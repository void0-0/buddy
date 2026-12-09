import type { MonthlyBudgetState } from "@buddy/budget-core";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { EffectiveSettingsChangeHooks } from "../../../../../common/settings/effective-settings-change-hooks";
import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { TemplateWriteLock } from "../../../shared/application/ports/template-write-lock";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";
import { HOUSEHOLD_ID, RENT_ID, resourcesFixture, SALARY_ID } from "../../../shared/testing/monthly-budget-state.mock";
import { MonthlyBudgetRoundingRewriter } from "./monthly-budget-rounding-rewriter.service";

/** Salary of 3,000.50 and rent of 1,200.50: both off the dollar. */
function offTheDollar(): MonthlyBudgetState {
    const resources = resourcesFixture();
    return {
        ...resources,
        fixedExpenses: resources.fixedExpenses.map((expense) => ({ ...expense, amountCents: 120_050 })),
        incomes: resources.incomes.map((income) =>
            income.id === SALARY_ID ? { ...income, amountCents: 300_050 } : income
        ),
        template: { lines: [] }
    };
}

describe("MonthlyBudgetRoundingRewriter", () => {
    let rewriter: MonthlyBudgetRoundingRewriter;
    let hooks: EffectiveSettingsChangeHooks;
    let lock: Mocked<TemplateWriteLock>;
    let stateReader: Mocked<MonthlyBudgetStateReader>;
    let appliers: Mocked<MonthlyBudgetRoundingAppliers>;

    beforeEach(async () => {
        hooks = new EffectiveSettingsChangeHooks();
        const { unit, unitRef } = await TestBed.solitary(MonthlyBudgetRoundingRewriter)
            .mock(EffectiveSettingsChangeHooks)
            .final(hooks)
            .compile();
        rewriter = unit;
        lock = unitRef.get(TemplateWriteLock);
        stateReader = unitRef.get(MonthlyBudgetStateReader);
        appliers = unitRef.get(MonthlyBudgetRoundingAppliers);
        stateReader.read.mockResolvedValue(offTheDollar());
        rewriter.onModuleInit();
    });

    it("locks the template, reads the state in the transaction and applies the rewrite", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();
        await hooks.run(
            {
                after: { amountRounding: "dollar" },
                before: { amountRounding: "exact" },
                householdId: HOUSEHOLD_ID,
                moduleId: "monthly-budget"
            },
            transaction
        );

        expect(lock.lockForWrite).toHaveBeenCalledWith(HOUSEHOLD_ID, transaction);
        expect(stateReader.read).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
        expect(appliers.apply).toHaveBeenCalledWith(
            HOUSEHOLD_ID,
            {
                fixedExpenses: [{ afterCents: 120_100, beforeCents: 120_050, id: RENT_ID }],
                incomes: [{ afterCents: 300_000, beforeCents: 300_050, id: SALARY_ID }],
                lines: [],
                variableExpenses: []
            },
            transaction
        );
        expect(lock.lockForWrite).toHaveBeenCalledBefore(stateReader.read);
    });

    it("does nothing when the rounding stays the same", async () => {
        expect.hasAssertions();

        await hooks.run(
            {
                after: { amountRounding: "dollar" },
                before: { amountRounding: "dollar" },
                householdId: HOUSEHOLD_ID,
                moduleId: "monthly-budget"
            },
            new MockDatabaseTransactions()
        );

        expect(lock.lockForWrite).not.toHaveBeenCalled();
        expect(appliers.apply).not.toHaveBeenCalled();
    });
});
