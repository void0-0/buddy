import type { EntityId } from "@buddy/contracts";

/** The household of a household-scoped request, as seen by the modules: resolved and checked by the guard. */
export interface HouseholdContext {
    readonly archived: boolean;
    readonly id: EntityId;
}

/** What a household-scoped operation does: reads are allowed on an archived household, writes are not. */
export const HouseholdAccess = {
    Read: "read",
    Write: "write"
} as const;

export type HouseholdAccess = (typeof HouseholdAccess)[keyof typeof HouseholdAccess];
