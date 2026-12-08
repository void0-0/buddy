import type { MonthlyBudgetState } from "@buddy/budget-core";
import { roundingImpactResponseSchema } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { type } from "arktype";
import { beforeEach, describe, expect, it } from "vitest";

import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import { HouseholdsService } from "../../../households/application/services/households.service";
import { HOUSEHOLD_ID, householdFixture, OTHER_HOUSEHOLD_ID } from "../../../households/testing/household.mock";
import { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsRepository } from "../repositories/settings.repository";
import { RoundingImpactService } from "./rounding-impact.service";

const MODULE_SCOPE = "module:monthly-budget";
const ACCOUNT_ID = "019b0e2a-6f70-7182-9d9e-0f1a2b3c4d5e";
const EXPENSE_ID = "019b0e2a-7081-7293-8eaf-1a2b3c4d5e6f";

/** A household whose only fixed expense costs 12.34 $, so it is not rounded to the dollar. */
const STATE: MonthlyBudgetState = {
    accounts: [{ id: ACCOUNT_ID, name: "Joint" }],
    fixedExpenses: [
        { accountId: ACCOUNT_ID, amountCents: 1234, dueDay: { day: 1, kind: "day" }, id: EXPENSE_ID, name: "Rent" }
    ],
    incomes: [],
    participants: [],
    template: { lines: [] },
    variableExpenses: []
};

describe("RoundingImpactService", () => {
    let service: RoundingImpactService;
    let repository: Mocked<SettingsRepository>;
    let householdsService: Mocked<HouseholdsService>;
    let stateReader: Mocked<MonthlyBudgetStateReader>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(RoundingImpactService).compile();
        service = unit;
        repository = unitRef.get(SettingsRepository);
        householdsService = unitRef.get(HouseholdsService);
        stateReader = unitRef.get(MonthlyBudgetStateReader);
        repository.findLayers.mockResolvedValue([SettingsLayer.empty(MODULE_SCOPE), SettingsLayer.empty("app")]);
    });

    it("previews the impact of a module value on every active household, with its name", async () => {
        expect.hasAssertions();

        householdsService.listActive.mockResolvedValue([
            householdFixture(),
            householdFixture({ id: OTHER_HOUSEHOLD_ID, name: "Cottage" })
        ]);
        stateReader.read.mockResolvedValue(STATE);

        const response = await service.preview(MODULE_SCOPE, { amountRounding: "dollar" });

        expect(roundingImpactResponseSchema(response)).not.toBeInstanceOf(type.errors);
        expect(response.rounding).toBe("dollar");
        expect(response.households.map(({ householdId, householdName }) => [householdId, householdName])).toStrictEqual(
            [
                [HOUSEHOLD_ID, "Home"],
                [OTHER_HOUSEHOLD_ID, "Cottage"]
            ]
        );
        expect(response.households[0]?.impact.items).toStrictEqual([
            {
                amountCents: 1234,
                direction: "ceil",
                expenseName: "Rent",
                incomeName: null,
                participantName: null,
                suggestedCents: 1300,
                target: { expenseId: EXPENSE_ID, kind: "fixedExpense" }
            }
        ]);
    });

    it("reads the monthly budget layers and the state of each household", async () => {
        expect.hasAssertions();

        householdsService.listActive.mockResolvedValue([householdFixture()]);
        stateReader.read.mockResolvedValue(STATE);

        await service.preview("app", { amountRounding: "dollar" });

        expect(repository.findLayers).toHaveBeenCalledWith([MODULE_SCOPE, "app"]);
        expect(stateReader.read).toHaveBeenCalledWith(HOUSEHOLD_ID);
    });

    it("keeps the module value when the app value changes", async () => {
        expect.hasAssertions();

        repository.findLayers.mockResolvedValue([
            SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
            SettingsLayer.empty("app")
        ]);
        householdsService.listActive.mockResolvedValue([]);

        await expect(service.preview("app", { amountRounding: "dollar" })).resolves.toStrictEqual({
            households: [],
            rounding: "multipleOf5"
        });
    });

    it("previews inheriting the app value when the module value is removed", async () => {
        expect.hasAssertions();

        repository.findLayers.mockResolvedValue([
            SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
            SettingsLayer.of("app", { amountRounding: "dollar" })
        ]);
        householdsService.listActive.mockResolvedValue([]);

        await expect(service.preview(MODULE_SCOPE, { amountRounding: null })).resolves.toMatchObject({
            rounding: "dollar"
        });
    });

    it("previews the code default when the app value is removed and nothing else sets it", async () => {
        expect.hasAssertions();

        repository.findLayers.mockResolvedValue([
            SettingsLayer.empty(MODULE_SCOPE),
            SettingsLayer.of("app", { amountRounding: "dollar" })
        ]);
        householdsService.listActive.mockResolvedValue([]);

        await expect(service.preview("app", { amountRounding: null })).resolves.toMatchObject({ rounding: "exact" });
    });

    it("returns an empty impact for a household without incomes or expenses", async () => {
        expect.hasAssertions();

        householdsService.listActive.mockResolvedValue([householdFixture()]);
        stateReader.read.mockResolvedValue({
            accounts: [],
            fixedExpenses: [],
            incomes: [],
            participants: [],
            template: { lines: [] },
            variableExpenses: []
        });

        const response = await service.preview("app", { amountRounding: "evenDollar" });

        expect(response.households).toStrictEqual([
            {
                householdId: HOUSEHOLD_ID,
                householdName: "Home",
                impact: {
                    directions: { contribution: "ceil", expense: "ceil", income: "floor", share: "ceil" },
                    items: [],
                    rounding: "evenDollar",
                    templateWillBeInvalid: false
                }
            }
        ]);
    });
});
