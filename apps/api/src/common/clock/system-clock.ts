import { TZDate } from "@date-fns/tz";
import { Inject, Injectable } from "@nestjs/common";
import { startOfDay } from "date-fns";

import type { Env } from "../config/env.schema";
import { ENV } from "../config/env.token";
import { Clock } from "./clock";

/** {@link Clock} adapter reading the system clock, in the configured `TZ`. */
@Injectable()
export class SystemClock extends Clock {
    private readonly timeZone: string;

    constructor(@Inject(ENV) env: Pick<Env, "TZ">) {
        super();
        this.timeZone = env.TZ;
    }

    public now(): TZDate {
        return TZDate.tz(this.timeZone);
    }

    public today(): TZDate {
        return startOfDay(this.now());
    }
}
