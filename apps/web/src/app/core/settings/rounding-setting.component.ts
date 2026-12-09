import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    input,
    resource,
    signal
} from "@angular/core";
import {
    Api,
    getAppSettings,
    getHouseholdModuleSettings,
    getHouseholdSettings,
    previewAppRoundingImpact,
    previewHouseholdModuleRoundingImpact,
    previewHouseholdRoundingImpact,
    updateAppSettings,
    updateHouseholdModuleSettings,
    updateHouseholdSettings
} from "@buddy/api-client";
import { roundingStep } from "@buddy/budget-core";
import { AMOUNT_ROUNDINGS } from "@buddy/contracts";
import type {
    AmountRounding,
    ModuleId,
    RoundingImpactResponse,
    SettingsResponse,
    UpdateSettingsRequest
} from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { isDefined } from "@recursyve/nice-ts-utils";

import { HouseholdContextService } from "../households/household-context.service";
import { BuddyAmountPipe } from "../i18n/buddy-amount.pipe";
import { Notifier } from "../notifications/notifier.service";
import { RealtimeService } from "../realtime/realtime.service";
import { RoundingImpactDialogComponent } from "./rounding-impact-dialog.component";

/** The choice of a settings layer: a rounding, or `inherit` (the layer stores nothing and follows the next one). */
export type RoundingChoice = AmountRounding | "inherit";

/** Value of the "inherit" radio button. */
export const INHERIT_CHOICE = "inherit";

/**
 * A settings layer: the global one (`app`), the current household's, or the layer of one module in the current
 * household.
 */
export type SettingsLayerRef =
    | { readonly kind: "app" }
    | { readonly kind: "household" }
    | { readonly kind: "householdModule"; readonly moduleId: ModuleId };

/** The layer with the household it belongs to, or `undefined` while a household layer has no current household. */
type ResolvedLayer =
    | { readonly householdId: string; readonly kind: "household" }
    | { readonly householdId: string; readonly kind: "householdModule"; readonly moduleId: ModuleId }
    | { readonly kind: "app" };

/**
 * The amount rounding of one settings layer. Choosing another value first previews its effects (the amounts it
 * rounds, per household) in {@link RoundingImpactDialogComponent}; it is saved only once confirmed. A household layer
 * can "inherit from the app" and a module layer "inherit from the household" (stores `null`); the response says what
 * inheriting currently gives. A household layer follows the current household and is disabled while it is archived.
 * Follows the changes made elsewhere in real time.
 */
@Component({
    selector: "buddy-rounding-setting",
    imports: [BuddyAmountPipe, RoundingImpactDialogComponent, TranslocoPipe],
    templateUrl: "./rounding-setting.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-4" }
})
export class RoundingSettingComponent {
    private readonly api = inject(Api);
    private readonly households = inject(HouseholdContextService);
    private readonly notifier = inject(Notifier);

    public readonly layer = input.required<SettingsLayerRef>();

    protected readonly roundings = AMOUNT_ROUNDINGS;
    protected readonly impact = signal<RoundingImpactResponse | null>(null);
    protected readonly pendingChoice = signal<RoundingChoice | null>(null);
    protected readonly busy = signal(false);

    /** Whether the layer can inherit (every layer but the app's). */
    protected readonly inheritable = computed(() => this.layer().kind !== "app");
    /** The key naming what "inherit" follows. */
    protected readonly inheritKey = computed(() =>
        this.layer().kind === "householdModule" ? "rounding.inherit.fromHousehold" : "rounding.inherit.fromApp"
    );
    /** A household layer cannot be changed while the household is archived. */
    protected readonly readOnly = computed(() => this.layer().kind !== "app" && this.households.isReadOnly());
    /** Name of the radio group, unique per layer. */
    protected readonly groupName = computed(() => {
        const layer = this.layer();
        return layer.kind === "householdModule" ? `rounding-${layer.kind}-${layer.moduleId}` : `rounding-${layer.kind}`;
    });

    private readonly resolvedLayer = computed((): ResolvedLayer | undefined => {
        const layer = this.layer();
        if (layer.kind === "app") {
            return layer;
        }
        const householdId = this.households.current()?.id;
        if (!isDefined(householdId)) {
            return undefined;
        }
        return layer.kind === "household"
            ? { householdId, kind: "household" }
            : { moduleId: layer.moduleId, householdId, kind: "householdModule" };
    });

    protected readonly settings = resource({
        loader: async ({ params }) => this.load(params),
        params: () => this.resolvedLayer()
    });

    /** The choice stored in this layer. */
    protected readonly storedChoice = computed((): RoundingChoice | null => {
        if (!this.settings.hasValue()) {
            return null;
        }
        return this.settings.value().values.amountRounding ?? (this.inheritable() ? INHERIT_CHOICE : "exact");
    });

    /** What the radio buttons show: the choice being previewed, else the stored one. */
    protected readonly shownChoice = computed(() => this.pendingChoice() ?? this.storedChoice());

    /** What inheriting gives: the more general layers' rounding. */
    protected readonly inheritedRounding = computed(() =>
        this.settings.hasValue() ? this.settings.value().inherited.amountRounding : null
    );

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["setting"],
            reload: () => {
                this.settings.reload();
            }
        });
    }

    /** Previews the effects of a new choice; the dialog then saves it or puts the stored choice back. */
    public async choose(choice: RoundingChoice): Promise<void> {
        const layer = this.resolvedLayer();
        if (choice === this.storedChoice() || this.busy() || this.readOnly() || !isDefined(layer)) {
            return;
        }
        this.pendingChoice.set(choice);
        this.busy.set(true);
        try {
            this.impact.set(await this.preview(layer, choice === INHERIT_CHOICE ? null : choice));
        } catch (error) {
            this.notifier.error(error);
            this.pendingChoice.set(null);
        } finally {
            this.busy.set(false);
        }
    }

    /** Saves the previewed choice. */
    public async save(): Promise<void> {
        const choice = this.pendingChoice();
        const layer = this.resolvedLayer();
        if (choice === null || !isDefined(layer)) {
            return;
        }
        this.busy.set(true);
        try {
            const body = { values: { amountRounding: choice === INHERIT_CHOICE ? null : choice } };
            this.settings.set(await this.update(layer, body));
            this.notifier.success("rounding.saved");
        } catch (error) {
            this.notifier.error(error);
        } finally {
            this.busy.set(false);
            this.impact.set(null);
            this.pendingChoice.set(null);
        }
    }

    /** Drops the previewed choice. */
    public cancel(): void {
        this.impact.set(null);
        this.pendingChoice.set(null);
    }

    protected onChange(event: Event): void {
        if (event.target instanceof HTMLInputElement) {
            const choice = event.target.value;
            const rounding = AMOUNT_ROUNDINGS.find((candidate) => candidate === choice);
            void this.choose(rounding ?? INHERIT_CHOICE);
        }
    }

    protected stepOf(rounding: AmountRounding): number {
        return roundingStep(rounding);
    }

    private async load(layer: ResolvedLayer): Promise<SettingsResponse> {
        switch (layer.kind) {
            case "app": {
                return this.api.invoke(getAppSettings, {});
            }
            case "household": {
                return this.api.invoke(getHouseholdSettings, { householdId: layer.householdId });
            }
            case "householdModule": {
                return this.api.invoke(getHouseholdModuleSettings, {
                    moduleId: layer.moduleId,
                    householdId: layer.householdId
                });
            }
        }
    }

    private async preview(
        layer: ResolvedLayer,
        amountRounding: AmountRounding | null
    ): Promise<RoundingImpactResponse> {
        const body = { amountRounding };
        switch (layer.kind) {
            case "app": {
                return this.api.invoke(previewAppRoundingImpact, { body });
            }
            case "household": {
                return this.api.invoke(previewHouseholdRoundingImpact, { body, householdId: layer.householdId });
            }
            case "householdModule": {
                return this.api.invoke(previewHouseholdModuleRoundingImpact, {
                    moduleId: layer.moduleId,
                    body,
                    householdId: layer.householdId
                });
            }
        }
    }

    private async update(layer: ResolvedLayer, body: UpdateSettingsRequest): Promise<SettingsResponse> {
        switch (layer.kind) {
            case "app": {
                return this.api.invoke(updateAppSettings, { body });
            }
            case "household": {
                return this.api.invoke(updateHouseholdSettings, { body, householdId: layer.householdId });
            }
            case "householdModule": {
                return this.api.invoke(updateHouseholdModuleSettings, {
                    moduleId: layer.moduleId,
                    body,
                    householdId: layer.householdId
                });
            }
        }
    }
}
