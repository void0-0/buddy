import type { BuddyModule } from "./core/modules/buddy-module";
import { MONTHLY_BUDGET_MODULE } from "./monthly-budget/monthly-budget.buddy-module";

/** The modules of this build, in navigation order: registering a module means adding it here. */
export const INSTALLED_MODULES: readonly BuddyModule[] = [MONTHLY_BUDGET_MODULE];
