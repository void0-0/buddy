import { type } from "arktype";
import { describe, expect, it } from "vitest";

import * as contracts from "./index.js";
import {
    accountInUseResponseSchema,
    amountNotRoundedResponseSchema,
    autoBalanceRequestSchema,
    budgetMonthListResponseSchema,
    createIncomeRequestSchema,
    createVariableExpenseRequestSchema,
    DomainErrorCode,
    domainErrorCodeSchema,
    householdModuleSettingScope,
    householdSettingScope,
    parseSettingScope,
    realtimeEventSchema,
    realtimeJoinHouseholdRequestSchema,
    realtimeJoinHouseholdResponseSchema,
    SETTING_DEFAULTS,
    SETTING_KEYS,
    settingScopeSchema,
    settingValueSchemas,
    templateInvalidResponseSchema,
    templateUpdateInvalidResponseSchema,
    templateValidationErrorSchema,
    updateBudgetMonthLineRequestSchema,
    updateSettingsRequestSchema,
    updateTemplateRequestSchema,
    validationErrorResponseSchema
} from "./index.js";

const ID_A = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const ID_B = "019b0e2a-4d5e-7f60-9b7c-8d9e0f1a2b3c";

function isType(value: unknown): value is type.Any {
    return typeof value === "function" && "toJsonSchema" in value && "expression" in value;
}

describe("DomainErrorCode", () => {
    it("uses each code as its own key", () => {
        expect.hasAssertions();

        for (const [key, value] of Object.entries(DomainErrorCode)) {
            expect(value).toBe(key);
        }
    });

    it("lists the codes the plan requires", () => {
        expect.hasAssertions();
        expect(Object.values(DomainErrorCode)).toStrictEqual(
            expect.arrayContaining([
                "HOUSEHOLD_SETUP_REQUIRED",
                "LAST_ACTIVE_HOUSEHOLD",
                "AMOUNT_NOT_ROUNDED",
                "TEMPLATE_VERSION_CONFLICT",
                "BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED"
            ])
        );
        expect(domainErrorCodeSchema("NOT_A_CODE")).toBeInstanceOf(type.errors);
    });
});

describe("settings", () => {
    it.each(["app", `household:${ID_A}`, `household:${ID_A}:module:monthly-budget`])(
        "accepts the scope %s",
        (value) => {
            expect.hasAssertions();
            expect(settingScopeSchema(value)).toBe(value);
        }
    );

    it.each([
        "",
        "module:monthly-budget",
        "household:",
        "household:1",
        "household:019b0e2a-3c4d-4e5f-8a6b-7c8d9e0f1a2b",
        `household:${ID_A}:module:`,
        `household:${ID_A}:module:themes`,
        `household:${ID_A}:modules:monthly-budget`,
        `household:${ID_A}x`,
        "apps"
    ])("rejects the scope %j", (value) => {
        expect.hasAssertions();
        expect(settingScopeSchema(value)).toBeInstanceOf(type.errors);
    });

    it("builds household and household module scopes that fit the scope column", () => {
        expect.hasAssertions();

        const moduleScope = householdModuleSettingScope(ID_A, contracts.MONTHLY_BUDGET_MODULE_ID);

        expect(householdSettingScope(ID_A)).toBe(`household:${ID_A}`);
        expect(moduleScope).toBe(`household:${ID_A}:module:monthly-budget`);
        expect(moduleScope).toHaveLength(68);
        expect(householdSettingScope(ID_A.toUpperCase())).toBe(`household:${ID_A}`);
    });

    it("parses each kind of scope", () => {
        expect.hasAssertions();
        expect(parseSettingScope("app")).toStrictEqual({ kind: "app" });
        expect(parseSettingScope(`household:${ID_A}`)).toStrictEqual({ householdId: ID_A, kind: "household" });
        expect(parseSettingScope(`household:${ID_A}:module:monthly-budget`)).toStrictEqual({
            householdId: ID_A,
            kind: "householdModule",
            moduleId: "monthly-budget"
        });
        expect(() => parseSettingScope("household:nope")).toThrow(RangeError);
    });

    it("has a schema and a valid default for every key", () => {
        expect.hasAssertions();

        for (const key of SETTING_KEYS) {
            expect(settingValueSchemas[key](SETTING_DEFAULTS[key])).toBe(SETTING_DEFAULTS[key]);
        }
    });

    it("accepts null to inherit a value and rejects an invalid value", () => {
        expect.hasAssertions();
        expect(updateSettingsRequestSchema({ values: { amountRounding: null } })).toStrictEqual({
            values: { amountRounding: null }
        });
        expect(updateSettingsRequestSchema({ values: { amountRounding: "cents" } })).toBeInstanceOf(type.errors);
    });

    it("rejects an unknown setting key", () => {
        expect.hasAssertions();
        expect(updateSettingsRequestSchema({ values: { amountRouding: "dollar" } })).toBeInstanceOf(type.errors);
    });
});

describe("request bodies", () => {
    it("removes undeclared keys", () => {
        expect.hasAssertions();
        expect(
            createIncomeRequestSchema({
                amountCents: 200_000,
                householdId: ID_B,
                name: "Salary",
                participantId: ID_A,
                schedule: { anchorDate: "2026-01-09", kind: "biweekly" }
            })
        ).toStrictEqual({
            amountCents: 200_000,
            name: "Salary",
            participantId: ID_A,
            schedule: { anchorDate: "2026-01-09", kind: "biweekly" }
        });
    });

    it("accepts a variable expense without a due day", () => {
        expect.hasAssertions();
        expect(
            createVariableExpenseRequestSchema({ accountId: ID_A, amountCents: 50_000, name: "Groceries" })
        ).toStrictEqual({ accountId: ID_A, amountCents: 50_000, name: "Groceries" });
    });

    it("validates a template update", () => {
        expect.hasAssertions();

        const body = {
            lines: [
                {
                    contributions: [{ amountCents: 30_000, incomeId: ID_B, occurrenceIndex: 1 }],
                    id: ID_A,
                    shares: [{ amountCents: 30_000, participantId: ID_B }]
                }
            ],
            version: 3
        };

        expect(updateTemplateRequestSchema(body)).toStrictEqual(body);
        expect(
            updateTemplateRequestSchema({
                lines: [
                    { contributions: [{ amountCents: 1, incomeId: ID_B, occurrenceIndex: 2 }], id: ID_A, shares: [] }
                ],
                version: 3
            })
        ).toBeInstanceOf(type.errors);
        expect(updateTemplateRequestSchema({ lines: [], version: -1 })).toBeInstanceOf(type.errors);
    });

    it("validates auto-balance options", () => {
        expect.hasAssertions();
        expect(
            autoBalanceRequestSchema({ distribution: "prorata", keptParticipantIds: [], target: { kind: "template" } })
        ).not.toBeInstanceOf(type.errors);
        expect(
            autoBalanceRequestSchema({ distribution: "equal", keptParticipantIds: [ID_A], target: { kind: "line" } })
        ).toBeInstanceOf(type.errors);
    });

    it("validates a budget month line update", () => {
        expect.hasAssertions();
        expect(updateBudgetMonthLineRequestSchema({ paid: true })).toStrictEqual({ paid: true });
        expect(updateBudgetMonthLineRequestSchema({ confirmArchive: true, paid: true })).toStrictEqual({
            confirmArchive: true,
            paid: true
        });
        expect(updateBudgetMonthLineRequestSchema({ confirmArchive: true })).toBeInstanceOf(type.errors);
    });
});

describe("templateValidationErrorSchema", () => {
    it("accepts an AMOUNT_NOT_ROUNDED error", () => {
        expect.hasAssertions();

        const error = {
            amountCents: 1234,
            code: "AMOUNT_NOT_ROUNDED",
            direction: "floor",
            rounding: "dollar",
            suggestedCents: 1200,
            target: { incomeId: ID_A, kind: "income" }
        };

        expect(templateValidationErrorSchema(error)).toStrictEqual(error);
    });

    it("rejects an error whose fields do not match its code", () => {
        expect.hasAssertions();
        expect(
            templateValidationErrorSchema({ actualCents: 1, code: "TEMPLATE_LINE_SHARES_MISMATCH", lineId: ID_A })
        ).toBeInstanceOf(type.errors);
    });
});

describe("realtimeEventSchema", () => {
    it("accepts an event with and without its optional fields", () => {
        expect.hasAssertions();
        expect(realtimeEventSchema({ action: "updated", entity: "setting", id: "app" })).not.toBeInstanceOf(
            type.errors
        );
        expect(
            realtimeEventSchema({
                action: "updated",
                entity: "setting",
                householdId: ID_A,
                id: `household:${ID_A}:module:monthly-budget`
            })
        ).not.toBeInstanceOf(type.errors);
        expect(
            realtimeEventSchema({ action: "updated", entity: "template", householdId: ID_A, id: ID_A, version: 4 })
        ).not.toBeInstanceOf(type.errors);
    });

    it("accepts the origin socket id of a valid shape only", () => {
        expect.hasAssertions();
        expect(
            realtimeEventSchema({
                action: "updated",
                entity: "setting",
                id: "app",
                originSocketId: "Ab3_x-9QzLmNoPqRsTuV"
            })
        ).not.toBeInstanceOf(type.errors);
        expect(
            realtimeEventSchema({ action: "updated", entity: "setting", id: "app", originSocketId: "not a socket id" })
        ).toBeInstanceOf(type.errors);
    });

    it("rejects an unknown action or entity", () => {
        expect.hasAssertions();
        expect(realtimeEventSchema({ action: "moved", entity: "template", id: ID_A })).toBeInstanceOf(type.errors);
        expect(realtimeEventSchema({ action: "created", entity: "sheet", id: ID_A })).toBeInstanceOf(type.errors);
    });
});

describe("app config", () => {
    it("accepts a currency code and a time zone", () => {
        expect.hasAssertions();
        expect(contracts.appConfigResponseSchema({ currency: "CAD", timeZone: "America/Toronto" })).toStrictEqual({
            currency: "CAD",
            timeZone: "America/Toronto"
        });
    });

    it("rejects a currency that is not an ISO 4217 code", () => {
        expect.hasAssertions();
        expect(contracts.appConfigResponseSchema({ currency: "cad", timeZone: "America/Toronto" })).toBeInstanceOf(
            type.errors
        );
    });
});

describe("health", () => {
    it("accepts the ok and unavailable bodies", () => {
        expect.hasAssertions();
        expect(contracts.healthStatusSchema({ database: "ok", status: "ok" })).not.toBeInstanceOf(type.errors);
        expect(contracts.healthUnavailableResponseSchema({ database: "down", status: "error" })).not.toBeInstanceOf(
            type.errors
        );
    });

    it("rejects a mixed body", () => {
        expect.hasAssertions();
        expect(contracts.healthStatusSchema({ database: "down", status: "ok" })).toBeInstanceOf(type.errors);
    });
});

describe("realtime messages", () => {
    it("accepts a household id and drops undeclared keys", () => {
        expect.hasAssertions();
        expect(realtimeJoinHouseholdRequestSchema({ extra: 1, householdId: ID_A })).toStrictEqual({
            householdId: ID_A
        });
    });

    it("rejects a household id that is not a UUID v7", () => {
        expect.hasAssertions();
        expect(realtimeJoinHouseholdRequestSchema({ householdId: "1" })).toBeInstanceOf(type.errors);
    });

    it("accepts both acknowledgements", () => {
        expect.hasAssertions();
        expect(realtimeJoinHouseholdResponseSchema({ householdId: ID_A, joined: true })).not.toBeInstanceOf(
            type.errors
        );
        expect(
            realtimeJoinHouseholdResponseSchema({
                issues: [{ code: "pattern", message: "must be a UUID", path: ["householdId"] }],
                joined: false
            })
        ).not.toBeInstanceOf(type.errors);
    });
});

describe("validationErrorResponseSchema", () => {
    it("accepts issues with nested paths", () => {
        expect.hasAssertions();
        expect(
            validationErrorResponseSchema({
                code: "VALIDATION_FAILED",
                issues: [{ code: "required", message: "must be present", path: ["lines", 0, "amountCents"] }],
                message: "Invalid request body"
            })
        ).not.toBeInstanceOf(type.errors);
    });

    it("rejects a response without issues", () => {
        expect.hasAssertions();
        expect(
            validationErrorResponseSchema({ code: "VALIDATION_FAILED", issues: [], message: "Invalid request body" })
        ).toBeInstanceOf(type.errors);
    });
});

describe("domain error bodies with details", () => {
    it("carries the suggested amount of an AMOUNT_NOT_ROUNDED error", () => {
        expect.hasAssertions();
        expect(
            amountNotRoundedResponseSchema({
                amountCents: 1234,
                code: "AMOUNT_NOT_ROUNDED",
                direction: "floor",
                message: "Not rounded",
                rounding: "dollar",
                suggestedCents: 1200
            })
        ).not.toBeInstanceOf(type.errors);
    });

    it("lists the expenses of an ACCOUNT_IN_USE error, at least one", () => {
        expect.hasAssertions();
        expect(
            accountInUseResponseSchema({
                code: "ACCOUNT_IN_USE",
                expenses: [{ id: ID_A, kind: "fixed", name: "Rent" }],
                message: "In use"
            })
        ).not.toBeInstanceOf(type.errors);
        expect(accountInUseResponseSchema({ code: "ACCOUNT_IN_USE", expenses: [], message: "In use" })).toBeInstanceOf(
            type.errors
        );
    });
});

describe("template and budget month responses", () => {
    it("validates a template update refusal, which only lists reference errors", () => {
        expect.hasAssertions();

        const body = {
            code: "TEMPLATE_UPDATE_INVALID",
            duplicateLineIds: [],
            errors: [{ code: "TEMPLATE_UNKNOWN_PARTICIPANT", lineId: ID_A, participantId: ID_B }],
            message: "refused",
            unknownLineIds: [ID_B]
        };

        expect(templateUpdateInvalidResponseSchema(body)).toStrictEqual(body);
        expect(
            templateUpdateInvalidResponseSchema({
                ...body,
                errors: [{ actualCents: 1, code: "TEMPLATE_LINE_SHARES_MISMATCH", expectedCents: 2, lineId: ID_A }]
            })
        ).toBeInstanceOf(type.errors);
    });

    it("validates the template invalid refusal of a generation", () => {
        expect.hasAssertions();

        const body = {
            code: "TEMPLATE_INVALID",
            errors: [{ actualCents: 1, code: "TEMPLATE_LINE_SHARES_MISMATCH", expectedCents: 2, lineId: ID_A }],
            message: "invalid"
        };

        expect(templateInvalidResponseSchema(body)).toStrictEqual(body);
    });

    it("validates the budget month list with its default month", () => {
        expect.hasAssertions();
        expect(budgetMonthListResponseSchema({ defaultMonth: null, months: [] })).toStrictEqual({
            defaultMonth: null,
            months: []
        });
        expect(budgetMonthListResponseSchema({ defaultMonth: "2026-13", months: [] })).toBeInstanceOf(type.errors);
    });
});

describe("JSON Schema", () => {
    const schemas = Object.entries(contracts).filter((entry): entry is [string, type.Any] => isType(entry[1]));

    it("exports schemas", () => {
        expect.hasAssertions();
        expect(schemas.length).toBeGreaterThan(50);
    });

    // The API documents its bodies from `toJsonSchema()`. date-fns calendar checks are predicates, which JSON Schema
    // cannot express: they fall back to their base (the pattern). Anything else (a morph, a Date) would throw here.
    it.each(schemas)("converts %s with a predicate fallback", (_name, schema) => {
        expect.hasAssertions();
        expect(() => schema.toJsonSchema({ fallback: { predicate: (ctx) => ctx.base } })).not.toThrow();
    });
});
