import { type } from "arktype";

import { entityIdSchema } from "../primitives/entity-id.js";
import { templateLineAmountsSchema } from "./template.js";

/** How auto-balance splits what the kept participants do not pay. */
export const AUTO_BALANCE_DISTRIBUTIONS = ["prorata", "equal"] as const;

export const autoBalanceDistributionSchema = type.enumerated(...AUTO_BALANCE_DISTRIBUTIONS);

export type AutoBalanceDistribution = typeof autoBalanceDistributionSchema.infer;

/** Which lines auto-balance rewrites: one line, or the whole template. */
export const autoBalanceTargetSchema = type({ "+": "delete", kind: "'line'", lineId: entityIdSchema }).or({
    "+": "delete",
    kind: "'template'"
});

export type AutoBalanceTarget = typeof autoBalanceTargetSchema.infer;

/** Auto-balance options, chosen in a dialog and never persisted. */
export const autoBalanceOptionsSchema = type({
    "+": "delete",
    distribution: autoBalanceDistributionSchema,
    keptParticipantIds: entityIdSchema.array(),
    target: autoBalanceTargetSchema
});

export type AutoBalanceOptions = typeof autoBalanceOptionsSchema.infer;

/** `POST /api/households/:householdId/monthly-budget/template/auto-balance` body. */
export const autoBalanceRequestSchema = autoBalanceOptionsSchema;

export type AutoBalanceRequest = typeof autoBalanceRequestSchema.infer;

/** Why auto-balance left a line unchanged, or could not fund a participant's share. */
export const AutoBalanceIssueCode = {
    /** The kept participants' shares already exceed the expense amount: the line is left unchanged. */
    AUTO_BALANCE_KEPT_SHARES_EXCEED_AMOUNT: "AUTO_BALANCE_KEPT_SHARES_EXCEED_AMOUNT",
    /** Every participant is kept but their shares do not add up to the expense: the line is left unchanged. */
    AUTO_BALANCE_NO_PARTICIPANT_TO_DISTRIBUTE: "AUTO_BALANCE_NO_PARTICIPANT_TO_DISTRIBUTE",
    /** A prorata split was asked but the participants to distribute have no planned income: line left unchanged. */
    AUTO_BALANCE_NO_PLANNED_INCOME: "AUTO_BALANCE_NO_PLANNED_INCOME",
    /** A participant got a share but has no paycheck to take it from: the share has no contributions. */
    AUTO_BALANCE_PARTICIPANT_WITHOUT_PAYCHECK: "AUTO_BALANCE_PARTICIPANT_WITHOUT_PAYCHECK",
    /** The line to balance does not exist. */
    AUTO_BALANCE_UNKNOWN_LINE: "AUTO_BALANCE_UNKNOWN_LINE"
} as const;

export type AutoBalanceIssueCode = (typeof AutoBalanceIssueCode)[keyof typeof AutoBalanceIssueCode];

export const autoBalanceIssueSchema = type({
    "+": "delete",
    code: type.enumerated(...Object.values(AutoBalanceIssueCode)),
    lineId: entityIdSchema,
    "participantId?": entityIdSchema
});

export type AutoBalanceIssue = typeof autoBalanceIssueSchema.infer;

/**
 * An auto-balance proposal: the new amounts of the balanced lines. Nothing is saved; applying the proposal is a
 * `PUT /template` with these lines.
 */
export const autoBalanceProposalSchema = type({
    "+": "delete",
    issues: autoBalanceIssueSchema.array(),
    lines: templateLineAmountsSchema.array()
});

export type AutoBalanceProposal = typeof autoBalanceProposalSchema.infer;
