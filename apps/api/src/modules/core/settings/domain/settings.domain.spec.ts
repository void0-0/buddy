import { describe, expect, it } from "vitest";

import { settingLayerScopes } from "./setting-layer-scopes";
import { SettingsLayer } from "./settings-layer.domain";
import { SettingsResolver } from "./settings-resolver";

describe("SettingsResolver", () => {
    const resolver = new SettingsResolver();

    it("falls back to the code defaults when no layer sets a key", () => {
        expect.hasAssertions();

        expect(resolver.resolve([])).toStrictEqual({ amountRounding: "exact" });
        expect(resolver.resolve([{}, {}])).toStrictEqual({ amountRounding: "exact" });
    });

    it("takes the value of the app layer over the default", () => {
        expect.hasAssertions();

        expect(resolver.resolve([{}, { amountRounding: "dollar" }])).toStrictEqual({ amountRounding: "dollar" });
    });

    it("takes the value of the most specific layer that sets the key", () => {
        expect.hasAssertions();

        expect(resolver.resolve([{ amountRounding: "multipleOf5" }, { amountRounding: "dollar" }])).toStrictEqual({
            amountRounding: "multipleOf5"
        });
    });

    it("accepts any number of layers, so a new layer does not change the consumers", () => {
        expect.hasAssertions();

        const householdLayer = {};
        const moduleLayer = { amountRounding: "evenDollar" } as const;

        expect(resolver.resolve([householdLayer, moduleLayer, { amountRounding: "dollar" }])).toStrictEqual({
            amountRounding: "evenDollar"
        });
    });

    it("uses the defaults it is given", () => {
        expect.hasAssertions();

        expect(new SettingsResolver({ amountRounding: "dollar" }).resolve([{}])).toStrictEqual({
            amountRounding: "dollar"
        });
    });
});

describe("settingLayerScopes", () => {
    it("resolves a module through its layer, then the app", () => {
        expect.hasAssertions();

        expect(settingLayerScopes("module:monthly-budget")).toStrictEqual(["module:monthly-budget", "app"]);
    });

    it("resolves the app through its own layer only", () => {
        expect.hasAssertions();

        expect(settingLayerScopes("app")).toStrictEqual(["app"]);
    });
});

describe("SettingsLayer", () => {
    it("stores a given value", () => {
        expect.hasAssertions();

        expect(SettingsLayer.empty("app").withChanges({ amountRounding: "dollar" }).values).toStrictEqual({
            amountRounding: "dollar"
        });
    });

    it("removes a key set to null, so it is inherited again", () => {
        expect.hasAssertions();

        const layer = SettingsLayer.of("module:monthly-budget", { amountRounding: "dollar" });

        expect(layer.withChanges({ amountRounding: null }).values).toStrictEqual({});
    });

    it("keeps a missing key, and leaves the original layer unchanged", () => {
        expect.hasAssertions();

        const layer = SettingsLayer.of("app", { amountRounding: "dollar" });
        const changed = layer.withChanges({});

        expect(changed.values).toStrictEqual({ amountRounding: "dollar" });
        expect(changed).not.toBe(layer);
        expect(changed.scope).toBe("app");
    });

    describe("changesFrom", () => {
        const layer = SettingsLayer.of("app", { amountRounding: "dollar" });

        it("keeps a value different from the stored one", () => {
            expect.hasAssertions();

            expect(layer.changesFrom({ amountRounding: "evenDollar" })).toStrictEqual({ amountRounding: "evenDollar" });
        });

        it("drops a value equal to the stored one", () => {
            expect.hasAssertions();

            expect(layer.changesFrom({ amountRounding: "dollar" })).toStrictEqual({});
        });

        it("keeps null for a stored key only", () => {
            expect.hasAssertions();

            expect(layer.changesFrom({ amountRounding: null })).toStrictEqual({ amountRounding: null });
            expect(SettingsLayer.empty("app").changesFrom({ amountRounding: null })).toStrictEqual({});
        });
    });
});
