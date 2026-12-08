import type { AutoBalanceOptions, AutoBalanceProposal, TemplateLine } from "@buddy/contracts";
import { describe, expect, it } from "vitest";

import { roundingStep } from "../rounding/rounding.js";
import type { MonthlyBudgetState } from "../state.js";
import { householdState, ID, lineById, withFixedExpense, withLine } from "../testing/fixtures.js";
import { autoBalance } from "./auto-balance.js";
import { validateTemplate } from "./validate-template.js";

const PRORATA_TEMPLATE: AutoBalanceOptions = {
    distribution: "prorata",
    keptParticipantIds: [],
    target: { kind: "template" }
};

function applyProposal(state: MonthlyBudgetState, proposal: AutoBalanceProposal): MonthlyBudgetState {
    return {
        ...state,
        template: {
            lines: state.template.lines.map((line): TemplateLine => {
                const balanced = proposal.lines.find((candidate) => candidate.id === line.id);
                return { ...line, ...balanced };
            })
        }
    };
}

function proposedLine(proposal: AutoBalanceProposal, id: string): AutoBalanceProposal["lines"][number] | undefined {
    return proposal.lines.find((line) => line.id === id);
}

describe("autoBalance", () => {
    it("splits every line in proportion to the planned monthly income, a biweekly income counting twice", () => {
        expect.hasAssertions();

        // Alex plans 2 x 2,000.00 = 4,000.00 a month, Sam 3,100.00. Rent is 1,200.00:
        // Alex 1,200.00 x 4,000 / 7,100 = 676.056..., Sam 523.943... -> 676.06 and 523.94 at the cent.
        const proposal = autoBalance(householdState(), PRORATA_TEMPLATE, "exact");

        expect(proposal.issues).toStrictEqual([]);
        expect(proposedLine(proposal, ID.lineRent)).toStrictEqual({
            contributions: [
                { amountCents: 33_803, incomeId: ID.alexPay, occurrenceIndex: 0 },
                { amountCents: 33_803, incomeId: ID.alexPay, occurrenceIndex: 1 },
                { amountCents: 52_394, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            id: ID.lineRent,
            shares: [
                { amountCents: 67_606, participantId: ID.alex },
                { amountCents: 52_394, participantId: ID.sam }
            ]
        });
    });

    it("splits in units of the rounding step", () => {
        expect.hasAssertions();

        // With whole dollars: Alex 676.056 -> 676, Sam 523.943 -> 524 (largest remainder).
        const proposal = autoBalance(householdState(), PRORATA_TEMPLATE, "dollar");

        expect(proposedLine(proposal, ID.lineRent)).toStrictEqual({
            contributions: [
                { amountCents: 33_800, incomeId: ID.alexPay, occurrenceIndex: 0 },
                { amountCents: 33_800, incomeId: ID.alexPay, occurrenceIndex: 1 },
                { amountCents: 52_400, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            id: ID.lineRent,
            shares: [
                { amountCents: 67_600, participantId: ID.alex },
                { amountCents: 52_400, participantId: ID.sam }
            ]
        });
    });

    it.each(["exact", "dollar", "evenDollar"] as const)(
        "proposes a valid template, with exact sums, for the %s rounding",
        (rounding) => {
            expect.hasAssertions();

            const state = householdState();
            const proposal = autoBalance(state, PRORATA_TEMPLATE, rounding);
            const balanced = applyProposal(state, proposal);
            const step = roundingStep(rounding);

            expect(proposal.lines).toHaveLength(4);
            expect(validateTemplate(balanced, rounding)).toStrictEqual([]);

            const amounts = proposal.lines.flatMap((line) => [
                ...line.shares.map((share) => share.amountCents),
                ...line.contributions.map((contribution) => contribution.amountCents)
            ]);

            expect(amounts.every((amount) => amount % step === 0)).toBe(true);
        }
    );

    it("splits in equal parts", () => {
        expect.hasAssertions();

        const proposal = autoBalance(
            householdState(),
            { distribution: "equal", keptParticipantIds: [], target: { kind: "line", lineId: ID.lineHydro } },
            "exact"
        );

        expect(proposal).toStrictEqual({
            issues: [],
            lines: [
                {
                    contributions: [
                        { amountCents: 2000, incomeId: ID.alexPay, occurrenceIndex: 0 },
                        { amountCents: 2000, incomeId: ID.alexPay, occurrenceIndex: 1 },
                        { amountCents: 4000, incomeId: ID.samPay, occurrenceIndex: 0 }
                    ],
                    id: ID.lineHydro,
                    shares: [
                        { amountCents: 4000, participantId: ID.alex },
                        { amountCents: 4000, participantId: ID.sam }
                    ]
                }
            ]
        });
    });

    it("gives the odd cent of an equal split to the first participant", () => {
        expect.hasAssertions();

        const state = withFixedExpense(householdState(), ID.hydro, { amountCents: 8001 });
        const line = proposedLine(
            autoBalance(
                state,
                { distribution: "equal", keptParticipantIds: [], target: { kind: "line", lineId: ID.lineHydro } },
                "exact"
            ),
            ID.lineHydro
        );

        expect(line?.shares).toStrictEqual([
            { amountCents: 4001, participantId: ID.alex },
            { amountCents: 4000, participantId: ID.sam }
        ]);
        expect(line?.contributions).toStrictEqual([
            { amountCents: 2001, incomeId: ID.alexPay, occurrenceIndex: 0 },
            { amountCents: 2000, incomeId: ID.alexPay, occurrenceIndex: 1 },
            { amountCents: 4000, incomeId: ID.samPay, occurrenceIndex: 0 }
        ]);
    });

    it("keeps the share and contributions of kept participants and splits the rest", () => {
        expect.hasAssertions();

        const state = householdState();
        const proposal = autoBalance(
            state,
            { distribution: "prorata", keptParticipantIds: [ID.sam], target: { kind: "line", lineId: ID.lineRent } },
            "exact"
        );

        expect(proposal).toStrictEqual({
            issues: [],
            lines: [
                {
                    contributions: [
                        { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 0 },
                        { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 1 },
                        { amountCents: 60_000, incomeId: ID.samPay, occurrenceIndex: 0 }
                    ],
                    id: ID.lineRent,
                    shares: [
                        { amountCents: 60_000, participantId: ID.alex },
                        { amountCents: 60_000, participantId: ID.sam }
                    ]
                }
            ]
        });
    });

    it("splits a share across paychecks in proportion to their amounts", () => {
        expect.hasAssertions();

        const base = householdState();
        const state: MonthlyBudgetState = {
            ...base,
            incomes: [
                ...base.incomes,
                {
                    amountCents: 100_000,
                    id: ID.samBonus,
                    name: "Sam side job",
                    participantId: ID.sam,
                    schedule: { kind: "middle" }
                }
            ],
            template: {
                lines: base.template.lines.map((line) => ({
                    ...line,
                    contributions: [
                        ...line.contributions,
                        { amountCents: 0, incomeId: ID.samBonus, occurrenceIndex: 0 }
                    ]
                }))
            }
        };
        const line = proposedLine(
            autoBalance(
                state,
                {
                    distribution: "equal",
                    keptParticipantIds: [ID.alex],
                    target: { kind: "line", lineId: ID.lineGroceries }
                },
                "exact"
            ),
            ID.lineGroceries
        );

        // Sam pays all 400.00 of groceries: 3,100 / 4,100 from the salary, 1,000 / 4,100 from the side job.
        expect(line?.contributions).toStrictEqual([
            { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 0 },
            { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 1 },
            { amountCents: 30_244, incomeId: ID.samPay, occurrenceIndex: 0 },
            { amountCents: 9756, incomeId: ID.samBonus, occurrenceIndex: 0 }
        ]);
    });

    it("leaves a line unchanged when the kept shares exceed the expense amount", () => {
        expect.hasAssertions();

        const state = householdState();
        const rent = lineById(state, ID.lineRent);
        const proposal = autoBalance(
            withLine(state, {
                ...rent,
                shares: [
                    { amountCents: 60_000, participantId: ID.alex },
                    { amountCents: 130_000, participantId: ID.sam }
                ]
            }),
            { distribution: "prorata", keptParticipantIds: [ID.sam], target: { kind: "line", lineId: ID.lineRent } },
            "exact"
        );

        expect(proposal).toStrictEqual({
            issues: [{ code: "AUTO_BALANCE_KEPT_SHARES_EXCEED_AMOUNT", lineId: ID.lineRent }],
            lines: []
        });
    });

    it("leaves a line unchanged when every participant is kept", () => {
        expect.hasAssertions();

        const state = householdState();
        const rent = lineById(state, ID.lineRent);
        const options: AutoBalanceOptions = {
            distribution: "equal",
            keptParticipantIds: [ID.alex, ID.sam],
            target: { kind: "line", lineId: ID.lineRent }
        };

        expect(autoBalance(state, options, "exact")).toStrictEqual({ issues: [], lines: [] });
        expect(
            autoBalance(
                withLine(state, {
                    ...rent,
                    shares: [
                        { amountCents: 50_000, participantId: ID.alex },
                        { amountCents: 50_000, participantId: ID.sam }
                    ]
                }),
                options,
                "exact"
            )
        ).toStrictEqual({
            issues: [{ code: "AUTO_BALANCE_NO_PARTICIPANT_TO_DISTRIBUTE", lineId: ID.lineRent }],
            lines: []
        });
    });

    it("cannot split in proportion to income when the participants to distribute have none", () => {
        expect.hasAssertions();

        const base = householdState();
        const state: MonthlyBudgetState = {
            ...base,
            incomes: base.incomes.filter((income) => income.id === ID.samPay)
        };

        expect(
            autoBalance(
                state,
                {
                    distribution: "prorata",
                    keptParticipantIds: [ID.sam],
                    target: { kind: "line", lineId: ID.lineRent }
                },
                "exact"
            )
        ).toStrictEqual({ issues: [{ code: "AUTO_BALANCE_NO_PLANNED_INCOME", lineId: ID.lineRent }], lines: [] });
    });

    it("reports a participant with a share but no paycheck", () => {
        expect.hasAssertions();

        const base = householdState();
        const state: MonthlyBudgetState = {
            ...base,
            incomes: base.incomes.filter((income) => income.id === ID.samPay)
        };
        const proposal = autoBalance(
            state,
            { distribution: "equal", keptParticipantIds: [], target: { kind: "line", lineId: ID.lineHydro } },
            "exact"
        );

        expect(proposal).toStrictEqual({
            issues: [
                { code: "AUTO_BALANCE_PARTICIPANT_WITHOUT_PAYCHECK", lineId: ID.lineHydro, participantId: ID.alex }
            ],
            lines: [
                {
                    contributions: [{ amountCents: 4000, incomeId: ID.samPay, occurrenceIndex: 0 }],
                    id: ID.lineHydro,
                    shares: [
                        { amountCents: 4000, participantId: ID.alex },
                        { amountCents: 4000, participantId: ID.sam }
                    ]
                }
            ]
        });
    });

    it("reports an unknown line", () => {
        expect.hasAssertions();
        expect(
            autoBalance(householdState(), { ...PRORATA_TEMPLATE, target: { kind: "line", lineId: ID.nope } }, "exact")
        ).toStrictEqual({ issues: [{ code: "AUTO_BALANCE_UNKNOWN_LINE", lineId: ID.nope }], lines: [] });
    });

    it("skips a line whose expense does not exist", () => {
        expect.hasAssertions();

        const base = householdState();
        const state: MonthlyBudgetState = {
            ...base,
            template: {
                lines: [
                    ...base.template.lines,
                    { contributions: [], expenseId: ID.ghost, expenseKind: "fixed", id: ID.lineGhost, shares: [] }
                ]
            }
        };

        expect(autoBalance(state, PRORATA_TEMPLATE, "exact").lines.map((line) => line.id)).not.toContain(ID.lineGhost);
    });

    it("does not mutate the state", () => {
        expect.hasAssertions();

        const state = householdState();
        autoBalance(state, PRORATA_TEMPLATE, "exact");

        expect(state).toStrictEqual(householdState());
    });
});
