import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { RowLock } from "../../../../../common/persistence/row-lock";
import { EffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { AmountNotRoundedException } from "../../domain/exceptions/amount-not-rounded.exception";
import { MonthlyBudgetRoundingService } from "./monthly-budget-rounding.service";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const MODULE_SCOPE = `household:${HOUSEHOLD_ID}:module:monthly-budget`;

describe("MonthlyBudgetRoundingService", () => {
    let service: MonthlyBudgetRoundingService;
    let settings: Mocked<EffectiveSettingsReader>;
    let transaction: MockDatabaseTransactions;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(MonthlyBudgetRoundingService).compile();
        service = unit;
        settings = unitRef.get(EffectiveSettingsReader);
        settings.effective.mockResolvedValue({ amountRounding: "multipleOf5" });
        transaction = new MockDatabaseTransactions();
    });

    it("reads the household's monthly budget layers FOR SHARE in the write transaction", async () => {
        expect.hasAssertions();

        await service.assertRounded(HOUSEHOLD_ID, 1500, "income", transaction);

        expect(settings.effective).toHaveBeenCalledWith(MODULE_SCOPE, { lock: RowLock.Share, transaction });
    });

    it("suggests rounding a non-conforming income down", async () => {
        expect.hasAssertions();

        await expect(service.assertRounded(HOUSEHOLD_ID, 1234, "income", transaction)).rejects.toThrow(
            expect.objectContaining({ direction: "floor", rounding: "multipleOf5", suggestedCents: 1000 })
        );
    });

    it("suggests rounding a non-conforming expense up", async () => {
        expect.hasAssertions();

        await expect(service.assertRounded(HOUSEHOLD_ID, 1234, "expense", transaction)).rejects.toThrow(
            expect.objectContaining({ direction: "ceil", suggestedCents: 1500 })
        );
    });

    it("accepts any amount when the rounding is exact", async () => {
        expect.hasAssertions();

        settings.effective.mockResolvedValue({ amountRounding: "exact" });

        await expect(service.assertRounded(HOUSEHOLD_ID, 1234, "expense", transaction)).resolves.toBeUndefined();
    });

    it("exposes the household's effective rounding", async () => {
        expect.hasAssertions();

        await expect(service.effectiveRounding(HOUSEHOLD_ID)).resolves.toBe("multipleOf5");
        expect(settings.effective).toHaveBeenCalledWith(MODULE_SCOPE, {});
    });

    it("throws an AmountNotRoundedException", async () => {
        expect.hasAssertions();

        await expect(service.assertRounded(HOUSEHOLD_ID, 1, "expense", transaction)).rejects.toBeInstanceOf(
            AmountNotRoundedException
        );
    });
});
