import { validateTemplate } from "@buddy/budget-core";
import type { MonthlyBudgetState } from "@buddy/budget-core";
import { DomainErrorCode } from "@buddy/contracts";
import type {
    EntityId,
    TemplateLine,
    TemplateLineAmounts,
    TemplateUpdateError,
    TemplateValidationError
} from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

/** What refuses a template update; the update is valid when every list is empty. */
export interface TemplateUpdateCheck {
    readonly duplicateLineIds: EntityId[];
    readonly errors: TemplateUpdateError[];
    readonly unknownLineIds: EntityId[];
}

const UPDATE_ERROR_CODES: ReadonlySet<TemplateValidationError["code"]> = new Set([
    DomainErrorCode.TEMPLATE_UNKNOWN_PARTICIPANT,
    DomainErrorCode.TEMPLATE_DUPLICATE_SHARE,
    DomainErrorCode.TEMPLATE_UNKNOWN_INCOME,
    DomainErrorCode.TEMPLATE_UNKNOWN_OCCURRENCE,
    DomainErrorCode.TEMPLATE_DUPLICATE_CONTRIBUTION
]);

/** The template lines once the listed lines have their shares and contributions replaced. */
export function applyTemplateUpdate(
    current: readonly TemplateLine[],
    updates: readonly TemplateLineAmounts[]
): TemplateLine[] {
    const byId = new Map(updates.map((update) => [update.id, update]));
    return current.map((line) => {
        const update = byId.get(line.id);
        return isDefined(update) ? { ...line, contributions: update.contributions, shares: update.shares } : line;
    });
}

/**
 * Checks the lines of a template update against the current template and the household's resources: every line must
 * be a line of the template, listed once, and its shares and contributions must refer to participants, incomes and
 * planned paycheck occurrences of the household, each once. The amounts themselves are not checked: an unbalanced
 * template can be saved, its validation reports it (`@buddy/budget-core` `validateTemplate` finds the reference
 * errors too).
 */
export function checkTemplateUpdate(
    updates: readonly TemplateLineAmounts[],
    current: readonly TemplateLine[],
    resources: Omit<MonthlyBudgetState, "template">
): TemplateUpdateCheck {
    const currentIds = new Set(current.map((line) => line.id));
    const seen = new Set<EntityId>();
    const duplicates = new Set<EntityId>();
    for (const update of updates) {
        if (seen.has(update.id)) {
            duplicates.add(update.id);
        }
        seen.add(update.id);
    }

    const updatedIds = new Set(updates.map((update) => update.id));
    const updatedLines = applyTemplateUpdate(current, updates).filter((line) => updatedIds.has(line.id));
    const errors = validateTemplate({ ...resources, template: { lines: updatedLines } }, "exact").filter(
        isTemplateUpdateError
    );

    return {
        duplicateLineIds: [...duplicates],
        errors,
        unknownLineIds: [...seen].filter((id) => !currentIds.has(id))
    };
}

/** Whether the check refuses the update. */
export function isTemplateUpdateRefused(check: TemplateUpdateCheck): boolean {
    return check.duplicateLineIds.length > 0 || check.errors.length > 0 || check.unknownLineIds.length > 0;
}

function isTemplateUpdateError(error: TemplateValidationError): error is TemplateUpdateError {
    return UPDATE_ERROR_CODES.has(error.code);
}
