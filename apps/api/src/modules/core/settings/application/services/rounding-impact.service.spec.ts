import type { MonthlyBudgetState } from "@buddy/budget-core";
import { roundingImpactResponseSchema } from "@buddy/contracts";
import type { SettingScope } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { type } from "arktype";
import { beforeEach, describe, expect, it } from "vitest";

import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import { HouseholdsService } from "../../../households/application/services/households.service";
import { HOUSEHOLD_ID, householdFixture, OTHER_HOUSEHOLD_ID } from "../../../households/testing/household.mock";
import { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsRepository } from "../repositories/settings.repository";
import { EffectiveSettingsChangesService } from "./effective-settings-changes.service";
import { RoundingImpactService } from "./rounding-impact.service";

const HOUSEHOLD_SCOPE: SettingScope = `household:${HOUSEHOLD_ID}`;
const MODULE_SCOPE: SettingScope = `household:${HOUSEHOLD_ID}:module:monthly-budget`;
const OTHER_MODULE_SCOPE: SettingScope = `household:${OTHER_HOUSEHOLD_ID}:module:monthly-budget`;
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
    /** The repository returns these layers (an empty one for any other scope), for the scopes it is asked. */
    function givenLayers(...layers: SettingsLayer[]): void {
        repository.findLayers.mockImplementation(async (scopes) =>
            Promise.resolve(
                scopes.map((scope) => layers.find((layer) => layer.scope === scope) ?? SettingsLayer.empty(scope))
            )
        );
    }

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
        const changes = new EffectiveSettingsChangesService(repository);
        unitRef
            .get(EffectiveSettingsChangesService)
            .compute.mockImplementation(async (...args) => changes.compute(...args));
        stateReader.read.mockResolvedValue(STATE);
        householdsService.get.mockResolvedValue(householdFixture());
        givenLayers();
    });

    it("previews the rewrite of an app value in every active household that inherits it, with its name", async () => {
        expect.hasAssertions();

        householdsService.listActive.mockResolvedValue([
            householdFixture(),
            householdFixture({ id: OTHER_HOUSEHOLD_ID, name: "Cottage" })
        ]);

        const response = await service.preview("app", { amountRounding: "dollar" });

        expect(roundingImpactResponseSchema(response)).not.toBeInstanceOf(type.errors);
        expect(response.rounding).toBe("dollar");
        expect(
            response.households.map(({ effectiveBefore, householdId, householdName }) => [
                householdId,
                householdName,
                effectiveBefore
            ])
        ).toStrictEqual([
            [HOUSEHOLD_ID, "Home", "exact"],
            [OTHER_HOUSEHOLD_ID, "Cottage", "exact"]
        ]);
        expect(response.households[0]?.impact.changes).toStrictEqual([
            {
                afterCents: 1300,
                beforeCents: 1234,
                direction: "ceil",
                expenseName: "Rent",
                incomeName: null,
                participantName: null,
                target: { expenseId: EXPENSE_ID, kind: "fixedExpense" }
            }
        ]);
        expect(stateReader.read).toHaveBeenCalledWith(HOUSEHOLD_ID);
    });

    it("leaves out the households whose own layers set the rounding", async () => {
        expect.hasAssertions();

        householdsService.listActive.mockResolvedValue([
            householdFixture(),
            householdFixture({ id: OTHER_HOUSEHOLD_ID, name: "Cottage" })
        ]);
        givenLayers(SettingsLayer.of(OTHER_MODULE_SCOPE, { amountRounding: "multipleOf5" }));

        const response = await service.preview("app", { amountRounding: "dollar" });

        expect(response.households.map((household) => household.householdId)).toStrictEqual([HOUSEHOLD_ID]);
        expect(stateReader.read).toHaveBeenCalledTimes(1);
    });

    it("previews a household value on that household only", async () => {
        expect.hasAssertions();

        givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));

        const response = await service.preview(HOUSEHOLD_SCOPE, { amountRounding: "multipleOf5" });

        expect(householdsService.get).toHaveBeenCalledWith(HOUSEHOLD_ID);
        expect(householdsService.listActive).not.toHaveBeenCalled();
        expect(response.rounding).toBe("multipleOf5");
        expect(
            response.households.map(({ effectiveBefore, householdId }) => [householdId, effectiveBefore])
        ).toStrictEqual([[HOUSEHOLD_ID, "dollar"]]);
    });

    it("lists no household when its module keeps its own value", async () => {
        expect.hasAssertions();

        givenLayers(SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }));

        await expect(service.preview(HOUSEHOLD_SCOPE, { amountRounding: "dollar" })).resolves.toStrictEqual({
            households: [],
            rounding: "multipleOf5"
        });
        expect(stateReader.read).not.toHaveBeenCalled();
    });

    it("previews inheriting the household value when the module value is removed", async () => {
        expect.hasAssertions();

        givenLayers(
            SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
            SettingsLayer.of(HOUSEHOLD_SCOPE, { amountRounding: "dollar" })
        );

        await expect(service.preview(MODULE_SCOPE, { amountRounding: null })).resolves.toMatchObject({
            households: [{ effectiveBefore: "multipleOf5", householdId: HOUSEHOLD_ID }],
            rounding: "dollar"
        });
    });

    it("previews the code default when the app value is removed and nothing else sets it", async () => {
        expect.hasAssertions();

        givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));
        householdsService.listActive.mockResolvedValue([]);

        await expect(service.preview("app", { amountRounding: null })).resolves.toStrictEqual({
            households: [],
            rounding: "exact"
        });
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
                effectiveBefore: "exact",
                householdId: HOUSEHOLD_ID,
                householdName: "Home",
                impact: {
                    changes: [],
                    directions: { contribution: "ceil", expense: "ceil", income: "floor", share: "ceil" },
                    newErrors: [],
                    rounding: "evenDollar",
                    templateWillBeInvalid: false
                }
            }
        ]);
    });
});
