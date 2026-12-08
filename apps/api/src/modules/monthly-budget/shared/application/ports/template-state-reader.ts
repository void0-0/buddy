import type { TemplateState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";

import type { RepositoryOptions } from "../../../../../common/persistence/repository-options";

/**
 * Reads the stored template lines of a household for the monthly budget state (port). A household without a template
 * has no lines. The state reader brings them in step with the resources.
 */
export abstract class TemplateStateReader {
    public abstract read(householdId: EntityId, options?: RepositoryOptions): Promise<TemplateState>;
}
