import { ISO_DATE_FORMAT } from "@buddy/contracts";
import type { IncomeSchedule, Weekday } from "@buddy/contracts";
import { format } from "date-fns";

/** The kinds of income schedules, in the order the editor offers them. */
export const SCHEDULE_KINDS = ["first", "middle", "last", "day", "nthWeekday", "lastWeekday", "biweekly"] as const;

export type ScheduleKind = IncomeSchedule["kind"];

/** The weekday a weekday schedule starts on (paydays are most often on Fridays). */
export const DEFAULT_PAY_WEEKDAY: Weekday = "friday";

/** The positions of a weekday in a month an `nthWeekday` schedule can use. */
export const WEEKDAY_POSITIONS = [1, 2, 3, 4] as const;

/**
 * The schedule after choosing another kind in the editor: the fields both kinds share are kept (the day, the weekday),
 * the others get a sensible default (the 1st, Friday, the first position, today as the biweekly anchor).
 */
export function scheduleOfKind(kind: ScheduleKind, current: IncomeSchedule, today: Date): IncomeSchedule {
    const weekday = "weekday" in current ? current.weekday : DEFAULT_PAY_WEEKDAY;
    switch (kind) {
        case "biweekly": {
            return {
                anchorDate: current.kind === "biweekly" ? current.anchorDate : format(today, ISO_DATE_FORMAT),
                kind
            };
        }
        case "day": {
            return { day: current.kind === "day" ? current.day : 1, kind };
        }
        case "first":
        case "last":
        case "middle": {
            return { kind };
        }
        case "lastWeekday": {
            return { kind, weekday };
        }
        case "nthWeekday": {
            return { kind, n: current.kind === "nthWeekday" ? current.n : 1, weekday };
        }
    }
}
