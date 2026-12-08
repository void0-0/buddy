import { TZDate } from "@date-fns/tz";
import { Inject, Injectable } from "@nestjs/common";
import { startOfDay } from "date-fns";

import type { Env } from "../config/env.schema";
import { ENV } from "../config/env.token";
import { Clock } from "./clock";
import type { ClockDate } from "./clock";

/** {@link Clock} adapter reading the system clock, in the configured `TZ`. */
@Injectable()
export class SystemClock extends Clock {
    private readonly timeZone: string;

    constructor(@Inject(ENV) env: Pick<Env, "TZ">) {
        super();
        this.timeZone = env.TZ;
    }

    public now(): ClockDate {
        return toClockDate(TZDate.tz(this.timeZone));
    }

    public today(): ClockDate {
        return toClockDate(startOfDay(TZDate.tz(this.timeZone)));
    }
}

/**
 * The only bridge between the two declarations of `TZDate` (see {@link Clock}): the same runtime class, read the same
 * way by date-fns (its construct symbol is registered globally), so the conversion is a type-level cast.
 */
export function toClockDate(date: TZDate): ClockDate {
    return date as unknown as ClockDate;
}
