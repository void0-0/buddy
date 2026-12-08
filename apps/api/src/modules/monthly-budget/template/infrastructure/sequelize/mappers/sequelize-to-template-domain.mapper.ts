import { expenseKindSchema, occurrenceIndexSchema } from "@buddy/contracts";
import type { TemplateContribution, TemplateLine, TemplateShare } from "@buddy/contracts";
import { arePropertiesDefined } from "@recursyve/nice-ts-utils";
import { type } from "arktype";

import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Template } from "../../../domain/template.domain";
import type { SequelizeTemplateContribution } from "../models/template-contribution.model";
import type { SequelizeTemplateLine } from "../models/template-line.model";
import type { SequelizeTemplateShare } from "../models/template-share.model";
import type { SequelizeTemplate } from "../models/template.model";

/** The rows of a template: the template, its lines, and the shares and contributions of those lines. */
export interface SequelizeTemplateRows {
    readonly contributions: readonly SequelizeTemplateContribution[];
    readonly lines: readonly SequelizeTemplateLine[];
    readonly shares: readonly SequelizeTemplateShare[];
    readonly template: SequelizeTemplate;
}

export function sequelizeToTemplateDomain(rows: SequelizeTemplateRows): Template {
    const { template } = rows;
    if (!arePropertiesDefined(template, "householdId", "id", "version")) {
        throw new UnableToTransformToDomainException("A template row lacks a required column");
    }

    return transformToDomain(Template, {
        householdId: template.householdId,
        id: template.id,
        lines: rows.lines.map((line) => toLine(line, rows)),
        version: template.version
    });
}

function toContribution(model: SequelizeTemplateContribution): TemplateContribution {
    if (!arePropertiesDefined(model, "amountCents", "incomeId", "occurrenceIndex")) {
        throw new UnableToTransformToDomainException("A template contribution row lacks a required column");
    }
    const occurrenceIndex = occurrenceIndexSchema(model.occurrenceIndex);
    if (occurrenceIndex instanceof type.errors) {
        throw new UnableToTransformToDomainException(
            `template_contributions.occurrence_index is invalid: ${occurrenceIndex.summary}`
        );
    }
    return { amountCents: model.amountCents, incomeId: model.incomeId, occurrenceIndex };
}

function toLine(model: SequelizeTemplateLine, rows: SequelizeTemplateRows): TemplateLine {
    if (!arePropertiesDefined(model, "expenseId", "expenseKind", "id")) {
        throw new UnableToTransformToDomainException("A template line row lacks a required column");
    }
    const expenseKind = expenseKindSchema(model.expenseKind);
    if (expenseKind instanceof type.errors) {
        throw new UnableToTransformToDomainException(`template_lines.expense_kind is invalid: ${expenseKind.summary}`);
    }

    return {
        contributions: rows.contributions
            .filter((contribution) => contribution.lineId === model.id)
            .map(toContribution),
        expenseId: model.expenseId,
        expenseKind,
        id: model.id,
        shares: rows.shares.filter((share) => share.lineId === model.id).map(toShare)
    };
}

function toShare(model: SequelizeTemplateShare): TemplateShare {
    if (!arePropertiesDefined(model, "amountCents", "participantId")) {
        throw new UnableToTransformToDomainException("A template share row lacks a required column");
    }
    return { amountCents: model.amountCents, participantId: model.participantId };
}
