import type { EntityId, TemplateLine } from "@buddy/contracts";

/**
 * The template of a household: one line per expense, each with the participants' shares and the paycheck
 * contributions that fund them. `version` is its optimistic lock, incremented by every change.
 */
export class Template {
    public householdId!: EntityId;
    public id!: EntityId;
    public lines!: TemplateLine[];
    public version!: number;
}
