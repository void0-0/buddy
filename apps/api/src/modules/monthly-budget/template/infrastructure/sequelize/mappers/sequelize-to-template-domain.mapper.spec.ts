import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import {
    ALEX_ID,
    HOUSEHOLD_ID,
    RENT_ID,
    RENT_LINE_ID,
    SALARY_ID
} from "../../../../shared/testing/monthly-budget-state.mock";
import { TEMPLATE_ID } from "../../../../template/testing/template.mock";
import type { SequelizeTemplateContribution } from "../models/template-contribution.model";
import type { SequelizeTemplateLine } from "../models/template-line.model";
import type { SequelizeTemplateShare } from "../models/template-share.model";
import type { SequelizeTemplate } from "../models/template.model";
import { sequelizeToTemplateDomain } from "./sequelize-to-template-domain.mapper";

const OTHER_LINE_ID = "019b0e2a-5e6f-7081-8c9d-0e1f2a3b4c5d";

/** A row as Sequelize returns it, for the mapper (only the attributes it reads). */
function row<T>(values: Partial<T>): T {
    return values as T;
}

function templateRows(
    overrides: { contributionOccurrence?: number; expenseKind?: string } = {}
): Parameters<typeof sequelizeToTemplateDomain>[0] {
    return {
        contributions: [
            row<SequelizeTemplateContribution>({
                amountCents: 80_000,
                incomeId: SALARY_ID,
                lineId: RENT_LINE_ID,
                occurrenceIndex: overrides.contributionOccurrence ?? 0
            })
        ],
        lines: [
            row<SequelizeTemplateLine>({
                expenseId: RENT_ID,
                expenseKind: overrides.expenseKind ?? "fixed",
                id: RENT_LINE_ID
            }),
            row<SequelizeTemplateLine>({ expenseId: RENT_ID, expenseKind: "variable", id: OTHER_LINE_ID })
        ],
        shares: [row<SequelizeTemplateShare>({ amountCents: 80_000, lineId: RENT_LINE_ID, participantId: ALEX_ID })],
        template: row<SequelizeTemplate>({ householdId: HOUSEHOLD_ID, id: TEMPLATE_ID, version: 7 })
    };
}

describe("sequelizeToTemplateDomain", () => {
    it("groups the shares and contributions under their line", () => {
        expect.hasAssertions();
        expect(sequelizeToTemplateDomain(templateRows())).toStrictEqual(
            expect.objectContaining({
                householdId: HOUSEHOLD_ID,
                id: TEMPLATE_ID,
                lines: [
                    {
                        contributions: [{ amountCents: 80_000, incomeId: SALARY_ID, occurrenceIndex: 0 }],
                        expenseId: RENT_ID,
                        expenseKind: "fixed",
                        id: RENT_LINE_ID,
                        shares: [{ amountCents: 80_000, participantId: ALEX_ID }]
                    },
                    { contributions: [], expenseId: RENT_ID, expenseKind: "variable", id: OTHER_LINE_ID, shares: [] }
                ],
                version: 7
            })
        );
    });

    it("refuses an unknown expense kind", () => {
        expect.hasAssertions();
        expect(() => sequelizeToTemplateDomain(templateRows({ expenseKind: "monthly" }))).toThrow(
            UnableToTransformToDomainException
        );
    });

    it("refuses an occurrence the template never plans", () => {
        expect.hasAssertions();
        expect(() => sequelizeToTemplateDomain(templateRows({ contributionOccurrence: 2 }))).toThrow(
            UnableToTransformToDomainException
        );
    });
});
