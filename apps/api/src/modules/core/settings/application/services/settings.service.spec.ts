import type { SettingScope } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { ConcurrentUpdateException } from "../../../../../common/domain/exceptions/concurrent-update.exception";
import { ActiveHouseholdsReader } from "../../../../../common/household-context/active-households-reader";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { EffectiveSettingsChangeHooks } from "../../../../../common/settings/effective-settings-change-hooks";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { HOUSEHOLD_ID, OTHER_HOUSEHOLD_ID } from "../../../households/testing/household.mock";
import { SettingConcurrentUpdateException } from "../../domain/exceptions/setting-concurrent-update.exception";
import { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsRepository } from "../repositories/settings.repository";
import { EffectiveSettingsChangesService } from "./effective-settings-changes.service";
import { SettingsService } from "./settings.service";

const HOUSEHOLD_SCOPE: SettingScope = `household:${HOUSEHOLD_ID}`;
const MODULE_SCOPE: SettingScope = `household:${HOUSEHOLD_ID}:module:monthly-budget`;
const OTHER_HOUSEHOLD_SCOPE: SettingScope = `household:${OTHER_HOUSEHOLD_ID}`;
const OTHER_MODULE_SCOPE: SettingScope = `household:${OTHER_HOUSEHOLD_ID}:module:monthly-budget`;

describe("SettingsService", () => {
    /** The repository returns these layers (an empty one for any other scope), for the scopes it is asked. */
    function givenLayers(...layers: SettingsLayer[]): void {
        repository.findLayers.mockImplementation(async (scopes) =>
            Promise.resolve(
                scopes.map((scope) => layers.find((layer) => layer.scope === scope) ?? SettingsLayer.empty(scope))
            )
        );
    }

    let service: SettingsService;
    let repository: Mocked<SettingsRepository>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let householdContext: Mocked<HouseholdContextResolver>;
    let activeHouseholds: Mocked<ActiveHouseholdsReader>;
    let hooks: EffectiveSettingsChangeHooks;
    let hookCalls: { householdId: string; rounding: [string, string] }[];
    let transactions: MockDatabaseTransactionsFactory;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        hooks = new EffectiveSettingsChangeHooks();
        hookCalls = [];
        hooks.register("monthly-budget", async (change) => {
            hookCalls.push({
                householdId: change.householdId,
                rounding: [change.before.amountRounding, change.after.amountRounding]
            });
            return Promise.resolve();
        });
        const { unit, unitRef } = await TestBed.solitary(SettingsService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .mock(EffectiveSettingsChangeHooks)
            .final(hooks)
            .compile();
        service = unit;
        repository = unitRef.get(SettingsRepository);
        publisher = unitRef.get(RealtimeEventPublisher);
        householdContext = unitRef.get(HouseholdContextResolver);
        activeHouseholds = unitRef.get(ActiveHouseholdsReader);
        // The real computation of the effective changes, on the mocked repository.
        const changes = new EffectiveSettingsChangesService(repository);
        unitRef
            .get(EffectiveSettingsChangesService)
            .compute.mockImplementation(async (...args) => changes.compute(...args));
        givenLayers();
    });

    describe("get", () => {
        it("returns the code defaults for an empty app layer", async () => {
            expect.hasAssertions();

            await expect(service.get("app")).resolves.toStrictEqual({
                effective: { amountRounding: "exact" },
                inherited: { amountRounding: "exact" },
                scope: "app",
                values: {}
            });
            expect(repository.findLayers).toHaveBeenCalledWith(["app"]);
        });

        it("resolves a household's module through its layer, the household layer, then the app layer", async () => {
            expect.hasAssertions();

            givenLayers(
                SettingsLayer.of(HOUSEHOLD_SCOPE, { amountRounding: "evenDollar" }),
                SettingsLayer.of("app", { amountRounding: "dollar" })
            );

            await expect(service.get(MODULE_SCOPE)).resolves.toStrictEqual({
                effective: { amountRounding: "evenDollar" },
                inherited: { amountRounding: "evenDollar" },
                scope: MODULE_SCOPE,
                values: {}
            });
            expect(repository.findLayers).toHaveBeenCalledWith([MODULE_SCOPE, HOUSEHOLD_SCOPE, "app"]);
        });

        it("says what the more general layers give, apart from the layer's own value", async () => {
            expect.hasAssertions();

            givenLayers(
                SettingsLayer.of(HOUSEHOLD_SCOPE, { amountRounding: "multipleOf5" }),
                SettingsLayer.of("app", { amountRounding: "dollar" })
            );

            await expect(service.get(HOUSEHOLD_SCOPE)).resolves.toStrictEqual({
                effective: { amountRounding: "multipleOf5" },
                inherited: { amountRounding: "dollar" },
                scope: HOUSEHOLD_SCOPE,
                values: { amountRounding: "multipleOf5" }
            });
        });
    });

    describe("effective", () => {
        it("prefers the module layer, then the household layer, then the app layer", async () => {
            expect.hasAssertions();

            givenLayers(
                SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
                SettingsLayer.of(HOUSEHOLD_SCOPE, { amountRounding: "evenDollar" }),
                SettingsLayer.of("app", { amountRounding: "dollar" })
            );

            await expect(service.effective(MODULE_SCOPE)).resolves.toStrictEqual({ amountRounding: "multipleOf5" });
        });

        it("reads the layers with the given lock and transaction", async () => {
            expect.hasAssertions();

            const transaction = new MockDatabaseTransactions();
            await service.effective(MODULE_SCOPE, { lock: RowLock.Share, transaction });

            expect(repository.findLayers).toHaveBeenCalledWith([MODULE_SCOPE, HOUSEHOLD_SCOPE, "app"], {
                lock: RowLock.Share,
                transaction
            });
        });
    });

    describe("update", () => {
        it("stores a module value under the household lock and the layer lock", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));

            await expect(
                service.update(MODULE_SCOPE, { values: { amountRounding: "evenDollar" } })
            ).resolves.toStrictEqual({
                effective: { amountRounding: "evenDollar" },
                inherited: { amountRounding: "dollar" },
                scope: MODULE_SCOPE,
                values: { amountRounding: "evenDollar" }
            });

            const transaction = transactions.spawned[0];

            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transaction);
            expect(repository.findLayers.mock.calls.slice(0, 2)).toStrictEqual([
                [[MODULE_SCOPE], { lock: RowLock.Update, transaction }],
                [[HOUSEHOLD_SCOPE, "app"], { lock: RowLock.Share, transaction }]
            ]);
            expect(repository.saveChanges).toHaveBeenCalledWith(
                SettingsLayer.empty(MODULE_SCOPE),
                { amountRounding: "evenDollar" },
                { transaction }
            );
            expect(transaction?.committed).toBe(true);
        });

        it("runs the hooks for the household only and publishes the change to its room", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));

            await service.update(MODULE_SCOPE, { values: { amountRounding: "evenDollar" } });

            expect(hookCalls).toStrictEqual([{ householdId: HOUSEHOLD_ID, rounding: ["dollar", "evenDollar"] }]);
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "setting", householdId: HOUSEHOLD_ID, id: MODULE_SCOPE },
                transactions.spawned[0]
            );
            expect(activeHouseholds.listActiveIds).not.toHaveBeenCalled();
        });

        it("runs no hook when a household value does not change what its module resolves to", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }));

            await service.update(HOUSEHOLD_SCOPE, { values: { amountRounding: "dollar" } });

            expect(repository.saveChanges).toHaveBeenCalledTimes(1);
            expect(hookCalls).toStrictEqual([]);
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "setting", householdId: HOUSEHOLD_ID, id: HOUSEHOLD_SCOPE },
                transactions.spawned[0]
            );
        });

        it("rounds, for an app value, only the active households whose layers inherit it", async () => {
            expect.hasAssertions();

            activeHouseholds.listActiveIds.mockResolvedValue([HOUSEHOLD_ID, OTHER_HOUSEHOLD_ID]);
            givenLayers(SettingsLayer.of(OTHER_HOUSEHOLD_SCOPE, { amountRounding: "evenDollar" }));

            await service.update("app", { values: { amountRounding: "dollar" } });

            const transaction = transactions.spawned[0];

            expect(householdContext.lockWritable.mock.calls).toStrictEqual([
                [HOUSEHOLD_ID, transaction],
                [OTHER_HOUSEHOLD_ID, transaction]
            ]);
            expect(repository.findLayers).toHaveBeenCalledWith([OTHER_MODULE_SCOPE, OTHER_HOUSEHOLD_SCOPE, "app"], {
                lock: RowLock.Share,
                transaction
            });
            expect(hookCalls).toStrictEqual([{ householdId: HOUSEHOLD_ID, rounding: ["exact", "dollar"] }]);
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "setting", id: "app" },
                transaction
            );
        });

        it("removes a value set to null, so the module inherits the household again", async () => {
            expect.hasAssertions();

            givenLayers(
                SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
                SettingsLayer.of("app", { amountRounding: "dollar" })
            );

            await expect(service.update(MODULE_SCOPE, { values: { amountRounding: null } })).resolves.toStrictEqual({
                effective: { amountRounding: "dollar" },
                inherited: { amountRounding: "dollar" },
                scope: MODULE_SCOPE,
                values: {}
            });
            expect(repository.saveChanges).toHaveBeenCalledWith(
                SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
                { amountRounding: null },
                { transaction: transactions.spawned[0] }
            );
            expect(hookCalls).toStrictEqual([{ householdId: HOUSEHOLD_ID, rounding: ["multipleOf5", "dollar"] }]);
        });

        it("falls back to the code default when the app value is removed", async () => {
            expect.hasAssertions();

            activeHouseholds.listActiveIds.mockResolvedValue([]);
            givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));

            await expect(service.update("app", { values: { amountRounding: null } })).resolves.toStrictEqual({
                effective: { amountRounding: "exact" },
                inherited: { amountRounding: "exact" },
                scope: "app",
                values: {}
            });
        });

        it("writes, rounds and publishes nothing when nothing changes", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));

            await expect(service.update("app", { values: { amountRounding: "dollar" } })).resolves.toStrictEqual({
                effective: { amountRounding: "dollar" },
                inherited: { amountRounding: "exact" },
                scope: "app",
                values: { amountRounding: "dollar" }
            });
            expect(repository.saveChanges).not.toHaveBeenCalled();
            expect(activeHouseholds.listActiveIds).not.toHaveBeenCalled();
            expect(hookCalls).toStrictEqual([]);
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("answers SETTING_CONCURRENT_UPDATE when the transaction retries are exhausted", async () => {
            expect.hasAssertions();

            transactions.spawn = async () => Promise.reject(new ConcurrentUpdateException());

            await expect(service.update("app", { values: { amountRounding: "dollar" } })).rejects.toThrow(
                SettingConcurrentUpdateException
            );
        });

        it("lets a concurrent update conflict through, without publishing", async () => {
            expect.hasAssertions();

            activeHouseholds.listActiveIds.mockResolvedValue([]);
            repository.saveChanges.mockRejectedValue(new SettingConcurrentUpdateException());

            await expect(service.update("app", { values: { amountRounding: "dollar" } })).rejects.toThrow(
                SettingConcurrentUpdateException
            );
            expect(publisher.publish).not.toHaveBeenCalled();
            expect(transactions.spawned[0]?.rolledBack).toBe(true);
        });
    });

    describe("household deletion", () => {
        it("soft-deletes the household's layers in the deleting transaction", async () => {
            expect.hasAssertions();

            const cascade = new HouseholdDeletionCascade();
            const { unit, unitRef } = await TestBed.solitary(SettingsService)
                .mock(HouseholdDeletionCascade)
                .final(cascade)
                .compile();
            unit.onModuleInit();
            const transaction = new MockDatabaseTransactions();

            await cascade.run(HOUSEHOLD_ID, transaction);

            expect(unitRef.get(SettingsRepository).softDeleteByHousehold).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                transaction
            });
        });
    });
});
