import type { TemplateState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";

/**
 * Reads the template of a household for the monthly budget state (port). The template domain binds its adapter once
 * it exists; until then `EmptyTemplateStateReader` stands in.
 */
export abstract class TemplateStateReader {
    public abstract read(householdId: EntityId): Promise<TemplateState>;
}
