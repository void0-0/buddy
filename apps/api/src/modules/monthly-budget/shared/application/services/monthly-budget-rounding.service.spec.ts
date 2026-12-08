import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { EffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader";
import { AmountNotRoundedException } from "../../domain/exceptions/amount-not-rounded.exception";
import { MonthlyBudgetRoundingService } from "./monthly-budget-rounding.service";

describe("MonthlyBudgetRoundingService", () => {
    let service: MonthlyBudgetRoundingService;
    let settings: Mocked<EffectiveSettingsReader>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(MonthlyBudgetRoundingService).compile();
        service = unit;
        settings = unitRef.get(EffectiveSettingsReader);
        settings.effective.mockResolvedValue({ amountRounding: "multipleOf5" });
    });

    it("reads the effective rounding of the monthly budget module", async () => {
        expect.hasAssertions();

        await service.assertRounded(1500, "income");

        expect(settings.effective).toHaveBeenCalledWith("module:monthly-budget");
    });

    it("suggests rounding a non-conforming income down", async () => {
        expect.hasAssertions();

        await expect(service.assertRounded(1234, "income")).rejects.toThrow(
            expect.objectContaining({ direction: "floor", rounding: "multipleOf5", suggestedCents: 1000 })
        );
    });

    it("suggests rounding a non-conforming expense up", async () => {
        expect.hasAssertions();

        await expect(service.assertRounded(1234, "expense")).rejects.toThrow(
            expect.objectContaining({ direction: "ceil", suggestedCents: 1500 })
        );
    });

    it("accepts any amount when the rounding is exact", async () => {
        expect.hasAssertions();

        settings.effective.mockResolvedValue({ amountRounding: "exact" });

        await expect(service.assertRounded(1234, "expense")).resolves.toBeUndefined();
    });

    it("exposes the effective rounding", async () => {
        expect.hasAssertions();

        await expect(service.effectiveRounding()).resolves.toBe("multipleOf5");
        expect(settings.effective).toHaveBeenCalledWith("module:monthly-budget");
    });

    it("throws an AmountNotRoundedException", async () => {
        expect.hasAssertions();

        await expect(service.assertRounded(1, "expense")).rejects.toBeInstanceOf(AmountNotRoundedException);
    });
});
