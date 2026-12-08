import type { EntityId } from "@buddy/contracts";

import type { RepositoryOptions } from "../../../../../../common/persistence/repository-options";

export interface NameLookupOptions extends RepositoryOptions {
    /** The participant being renamed, which does not count. */
    excludeId?: EntityId;
}
