import type { HouseholdContext } from "./household-context";

/** The part of an HTTP request the household context reads and writes. */
export interface HouseholdScopedRequest {
    /** Set by `HouseholdContextGuard` once the household of the route is resolved. */
    household?: HouseholdContext;
    method: string;
    params: Partial<Record<string, string>>;
}
