import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    input,
    resource,
    signal
} from "@angular/core";
import { Api, getSettings, previewRoundingImpact, updateSettings } from "@buddy/api-client";
import { roundingStep } from "@buddy/budget-core";
import { AMOUNT_ROUNDINGS, APP_SETTING_SCOPE } from "@buddy/contracts";
import type { AmountRounding, RoundingImpactResponse, SettingScope } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";

import { BuddyAmountPipe } from "../i18n/buddy-amount.pipe";
import { Notifier } from "../notifications/notifier.service";
import { RealtimeService } from "../realtime/realtime.service";
import { RoundingImpactDialogComponent } from "./rounding-impact-dialog.component";

/** The choice of a settings layer: a rounding, or `inherit` (the layer stores nothing and follows the app). */
export type RoundingChoice = AmountRounding | "inherit";

/** Value of the "inherit" radio button. */
export const INHERIT_CHOICE = "inherit";

/**
 * The amount rounding of one settings layer (`app` or a module scope). Choosing another value first previews its
 * effects (`previewRoundingImpact`) in {@link RoundingImpactDialogComponent}; it is saved only once confirmed. A module
 * layer can also "inherit from the app" (stores `null`). Follows the changes made elsewhere in real time.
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
    private readonly notifier = inject(Notifier);

    /** Offers "inherit from the app" (a module layer). */
    public readonly inheritable = input(false, { transform: booleanAttribute });
    public readonly scope = input.required<SettingScope>();

    protected readonly roundings = AMOUNT_ROUNDINGS;
    protected readonly impact = signal<RoundingImpactResponse | null>(null);
    protected readonly pendingChoice = signal<RoundingChoice | null>(null);
    protected readonly busy = signal(false);

    protected readonly settings = resource({
        loader: async ({ params }) => this.api.invoke(getSettings, { scope: params }),
        params: () => this.scope()
    });

    /** The app layer, for "inherit (currently …)". */
    protected readonly appSettings = resource({
        loader: async () => this.api.invoke(getSettings, { scope: APP_SETTING_SCOPE }),
        params: () => (this.inheritable() ? APP_SETTING_SCOPE : undefined)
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

    protected readonly appRounding = computed(() =>
        this.appSettings.hasValue() ? this.appSettings.value().effective.amountRounding : null
    );

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["setting"],
            reload: () => {
                this.settings.reload();
                this.appSettings.reload();
            }
        });
    }

    /** Previews the effects of a new choice; the dialog then saves it or puts the stored choice back. */
    public async choose(choice: RoundingChoice): Promise<void> {
        if (choice === this.storedChoice() || this.busy()) {
            return;
        }
        this.pendingChoice.set(choice);
        this.busy.set(true);
        try {
            const impact = await this.api.invoke(previewRoundingImpact, {
                body: { amountRounding: choice === INHERIT_CHOICE ? null : choice },
                scope: this.scope()
            });
            this.impact.set(impact);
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
        if (choice === null) {
            return;
        }
        this.busy.set(true);
        try {
            const settings = await this.api.invoke(updateSettings, {
                body: { values: { amountRounding: choice === INHERIT_CHOICE ? null : choice } },
                scope: this.scope()
            });
            this.settings.set(settings);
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
}
