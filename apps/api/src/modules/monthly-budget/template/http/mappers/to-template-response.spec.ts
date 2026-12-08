import { templateResponseSchema } from "@buddy/contracts";
import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { transformToDomain } from "../../../../../common/persistence/transform-to-domain";
import { HOUSEHOLD_ID } from "../../../shared/testing/monthly-budget-state.mock";
import { templateFixture } from "../../../template/testing/template.mock";
import { TemplateSnapshot } from "../../domain/template-snapshot.domain";
import { toTemplateResponse } from "./to-template-response";

describe("toTemplateResponse", () => {
    it("answers a body the contracts schema accepts", () => {
        expect.hasAssertions();

        const response = toTemplateResponse(
            transformToDomain(TemplateSnapshot, {
                householdId: HOUSEHOLD_ID,
                lines: templateFixture().lines,
                validation: [],
                version: 3
            })
        );

        expect(templateResponseSchema(response)).not.toBeInstanceOf(type.errors);
        expect(response.lines).toStrictEqual(templateFixture().lines);
    });
});
