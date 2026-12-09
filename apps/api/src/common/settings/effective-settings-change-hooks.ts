import type { EffectiveSettings, EntityId, ModuleId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../transactions/database-transactions";

/** The effective settings of one module of one household, before and after a settings change. */
export interface EffectiveSettingsChange {
    readonly after: EffectiveSettings;
    readonly before: EffectiveSettings;
    readonly householdId: EntityId;
    readonly moduleId: ModuleId;
}

/** Reacts to a change of the effective settings of a module of a household, inside the transaction saving it. */
export type EffectiveSettingsChangeHandler = (
    change: EffectiveSettingsChange,
    transaction: DatabaseTransactions
) => Promise<void>;

/**
 * Registry of what follows a change of the effective settings of a household's module (the monthly budget rounds its
 * amounts to a new `amountRounding`). The settings module runs it in the transaction saving a setting, once per
 * household and module whose effective settings change; a module registers its handler at startup (`onModuleInit`),
 * so the settings module never imports it. Bound by the global `SettingsAccessModule`.
 */
@Injectable()
export class EffectiveSettingsChangeHooks {
    private readonly handlers = new Map<ModuleId, EffectiveSettingsChangeHandler[]>();

    /** Registers a handler of the changes of one module's effective settings. */
    public register(moduleId: ModuleId, handler: EffectiveSettingsChangeHandler): void {
        this.handlers.set(moduleId, [...(this.handlers.get(moduleId) ?? []), handler]);
    }

    /** Runs every handler registered for the change's module, in registration order, in `transaction`. */
    public async run(change: EffectiveSettingsChange, transaction: DatabaseTransactions): Promise<void> {
        for (const handler of this.handlers.get(change.moduleId) ?? []) {
            await handler(change, transaction);
        }
    }
}
