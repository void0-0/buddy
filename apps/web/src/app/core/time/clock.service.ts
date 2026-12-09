import { computed, DestroyRef, effect, inject, Service, signal, untracked } from "@angular/core";
import type { Signal } from "@angular/core";
import { MONTH_FORMAT } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { addDays, addMonths, differenceInMilliseconds, format, startOfDay, startOfMonth } from "date-fns";

import { AppConfigService } from "../app-config/app-config.service";

/**
 * The current date in the instance time zone (`GET /api/app-config`), so "today" on the web is the API's today
 * whatever the browser zone. It is a signal that ticks at each midnight of that zone, so a tab left open across
 * midnight moves to the new day (and month). Specs replace it to pin the date.
 */
@Service()
export class Clock {
    private readonly appConfig = inject(AppConfigService);
    private readonly todayState = signal<TZDate>(TZDate.tz(this.appConfig.config().timeZone));
    private timer: ReturnType<typeof setTimeout> | undefined;

    /** Now, as a `TZDate` in the instance time zone (what `@buddy/budget-core` takes as `today`); ticks daily. */
    public readonly today: Signal<TZDate> = this.todayState.asReadonly();

    /** The current month, `YYYY-MM`. */
    public readonly currentMonth = computed(() => format(this.todayState(), MONTH_FORMAT));

    /** The month after the current one, `YYYY-MM`. */
    public readonly nextMonth = computed(() => format(addMonths(startOfMonth(this.todayState()), 1), MONTH_FORMAT));

    constructor() {
        effect(() => {
            const { timeZone } = this.appConfig.config();
            untracked(() => {
                this.tick(timeZone);
            });
        });
        inject(DestroyRef).onDestroy(() => {
            clearTimeout(this.timer);
        });
    }

    /** Sets today in the time zone, and plans the next tick at the next midnight there. */
    private tick(timeZone: string): void {
        clearTimeout(this.timer);
        const now = TZDate.tz(timeZone);
        this.todayState.set(now);
        const nextMidnight = startOfDay(addDays(now, 1));
        this.timer = setTimeout(
            () => {
                this.tick(timeZone);
            },
            differenceInMilliseconds(nextMidnight, now)
        );
    }
}
