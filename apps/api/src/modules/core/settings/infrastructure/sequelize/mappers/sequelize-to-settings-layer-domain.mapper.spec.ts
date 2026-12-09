import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { SettingsLayer } from "../../../domain/settings-layer.domain";
import type { SequelizeSetting } from "../models/setting.model";
import { sequelizeToSettingsLayerDomain } from "./sequelize-to-settings-layer-domain.mapper";

function row(values: Partial<SequelizeSetting>): SequelizeSetting {
    return values as SequelizeSetting;
}

describe("sequelizeToSettingsLayerDomain", () => {
    it("builds the layer from its rows", () => {
        expect.hasAssertions();

        const layer = sequelizeToSettingsLayerDomain("app", [
            row({ key: "amountRounding", scope: "app", value: "dollar" })
        ]);

        expect(layer).toBeInstanceOf(SettingsLayer);
        expect(layer.scope).toBe("app");
        expect(layer.values).toStrictEqual({ amountRounding: "dollar" });
    });

    it("builds an empty layer without rows", () => {
        expect.hasAssertions();

        expect(
            sequelizeToSettingsLayerDomain("household:019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b:module:monthly-budget", [])
                .values
        ).toStrictEqual({});
    });

    it.each([
        ["an unknown value", "cents"],
        ["a value of the wrong type", 100],
        ["a null value", null],
        ["an object value", { rounding: "dollar" }]
    ])("throws on %s, naming the key", (_label, value) => {
        expect.hasAssertions();

        const rows = [row({ key: "amountRounding", scope: "app", value })];

        expect(() => sequelizeToSettingsLayerDomain("app", rows)).toThrow(UnableToTransformToDomainException);
        expect(() => sequelizeToSettingsLayerDomain("app", rows)).toThrow(/amountRounding/u);
    });

    it("throws on an unknown key", () => {
        expect.hasAssertions();

        expect(() =>
            sequelizeToSettingsLayerDomain("app", [row({ key: "theme", scope: "app", value: "dark" })])
        ).toThrow(/Unknown setting key theme/u);
    });

    it("throws on a row of another scope", () => {
        expect.hasAssertions();

        expect(() =>
            sequelizeToSettingsLayerDomain("app", [
                row({
                    key: "amountRounding",
                    scope: "household:019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b:module:monthly-budget",
                    value: "dollar"
                })
            ])
        ).toThrow(UnableToTransformToDomainException);
    });
});
