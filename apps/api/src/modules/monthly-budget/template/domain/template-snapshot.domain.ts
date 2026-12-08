import type { EntityId, TemplateLine, TemplateValidationError } from "@buddy/contracts";

/**
 * What the template use cases answer: the lines in template order, kept in step with the household's resources, the
 * version to send back with a change, and the validation with the effective rounding (valid when empty).
 */
export class TemplateSnapshot {
    public householdId!: EntityId;
    public lines!: TemplateLine[];
    public validation!: TemplateValidationError[];
    public version!: number;
}
