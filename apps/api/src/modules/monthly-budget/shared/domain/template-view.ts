import { reconcileTemplate, sortTemplateLines } from "@buddy/budget-core";
import type { TemplateSyncContext } from "@buddy/budget-core";
import type { TemplateLine } from "@buddy/contracts";

/** The stored lines brought in step with the resources, and which of them were added. */
export interface ReconciledTemplateLines {
    /** The lines created for expenses that had none (to store). */
    readonly added: TemplateLine[];
    /** Every line, in template order. */
    readonly lines: TemplateLine[];
}

/** Whether an expense has no line in the stored template (the line to create when the template is next written). */
export function hasMissingLines(stored: readonly TemplateLine[], context: TemplateSyncContext): boolean {
    return reconcileStoredLines(stored, context, placeholderIds()).added.length > 0;
}

/**
 * The stored template lines brought in step with the household's resources (`@buddy/budget-core`
 * `reconcileTemplate`), in template order: lines of deleted expenses and shares or contributions of deleted
 * participants, incomes or occurrences are dropped, new participants and incomes get 0, and an expense without a line
 * gets one, with an id from `createLineId`.
 */
export function reconcileStoredLines(
    stored: readonly TemplateLine[],
    context: TemplateSyncContext,
    createLineId: () => string
): ReconciledTemplateLines {
    const storedIds = new Set(stored.map((line) => line.id));
    const lines = sortTemplateLines(reconcileTemplate(stored, context, createLineId), context);
    return { added: lines.filter((line) => !storedIds.has(line.id)), lines };
}

/**
 * The template as read without writing: {@link reconcileStoredLines} without adding lines, so an expense without a line
 * stays without one (the validation reports `TEMPLATE_MISSING_LINE`).
 */
export function templateView(stored: readonly TemplateLine[], context: TemplateSyncContext): TemplateLine[] {
    const { added, lines } = reconcileStoredLines(stored, context, placeholderIds());
    const addedIds = new Set(added.map((line) => line.id));
    return lines.filter((line) => !addedIds.has(line.id));
}

/** Ids for lines that are never stored, only told apart from the stored ones. */
function placeholderIds(): () => string {
    let count = 0;
    return () => `missing-line-${String(count++)}`;
}
