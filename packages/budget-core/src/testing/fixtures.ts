import type { TemplateLine } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { FixedExpenseState, IncomeState, MonthlyBudgetState, VariableExpenseState } from "../state.js";

/** UUID v7 ids of the fixture entities, by readable name. */
export const ID = {
    accountA: "019b0e2a-0000-7000-8000-000000000001",
    alex: "019b0e2a-0000-7000-8000-000000000002",
    alexPay: "019b0e2a-0000-7000-8000-000000000003",
    fixed31: "019b0e2a-0000-7000-8000-000000000004",
    fixed5a: "019b0e2a-0000-7000-8000-000000000005",
    fixed5b: "019b0e2a-0000-7000-8000-000000000006",
    fixedLast: "019b0e2a-0000-7000-8000-000000000007",
    ghost: "019b0e2a-0000-7000-8000-000000000008",
    ghostAccount: "019b0e2a-0000-7000-8000-000000000009",
    ghostPay: "019b0e2a-0000-7000-8000-00000000000a",
    groceries: "019b0e2a-0000-7000-8000-00000000000b",
    hydro: "019b0e2a-0000-7000-8000-00000000000c",
    insurance: "019b0e2a-0000-7000-8000-00000000000d",
    internet: "019b0e2a-0000-7000-8000-00000000000e",
    joint: "019b0e2a-0000-7000-8000-00000000000f",
    kim: "019b0e2a-0000-7000-8000-000000000010",
    lineGhost: "019b0e2a-0000-7000-8000-000000000011",
    lineGroceries: "019b0e2a-0000-7000-8000-000000000012",
    lineHydro: "019b0e2a-0000-7000-8000-000000000013",
    lineInternet: "019b0e2a-0000-7000-8000-000000000014",
    linePhone: "019b0e2a-0000-7000-8000-000000000015",
    lineRent: "019b0e2a-0000-7000-8000-000000000016",
    lineRent2: "019b0e2a-0000-7000-8000-000000000017",
    lineX: "019b0e2a-0000-7000-8000-000000000018",
    missing: "019b0e2a-0000-7000-8000-000000000019",
    nope: "019b0e2a-0000-7000-8000-00000000001a",
    other: "019b0e2a-0000-7000-8000-00000000001b",
    phone: "019b0e2a-0000-7000-8000-00000000001c",
    rent: "019b0e2a-0000-7000-8000-00000000001d",
    sam: "019b0e2a-0000-7000-8000-00000000001e",
    samBonus: "019b0e2a-0000-7000-8000-00000000001f",
    samPay: "019b0e2a-0000-7000-8000-000000000020",
    savings: "019b0e2a-0000-7000-8000-000000000021",
    variable2: "019b0e2a-0000-7000-8000-000000000022",
    variableEau: "019b0e2a-0000-7000-8000-000000000023",
    variableElec: "019b0e2a-0000-7000-8000-000000000024",
    x: "019b0e2a-0000-7000-8000-000000000025"
} as const;

/**
 * A two-participant household used across the specs:
 * - Alex is paid 2,000.00 every two weeks (anchor Friday 2026-01-02: January 2026 has three paychecks, the 2nd, 16th
 *   and 30th; February two, the 13th and 27th);
 * - Sam is paid 3,100.00 on the 1st.
 *
 * The template is valid with the `exact` and `dollar` roundings. Its lines are deliberately not in template order.
 */
export function householdState(): MonthlyBudgetState {
    return {
        accounts: [
            { id: ID.joint, name: "Joint account" },
            { id: ID.savings, name: "Savings" }
        ],
        fixedExpenses: [
            { accountId: ID.joint, amountCents: 120_000, dueDay: { day: 1, kind: "day" }, id: ID.rent, name: "Rent" },
            { accountId: ID.joint, amountCents: 8000, dueDay: { kind: "last" }, id: ID.hydro, name: "Hydro" }
        ],
        incomes: [
            {
                amountCents: 200_000,
                id: ID.alexPay,
                name: "Alex salary",
                participantId: ID.alex,
                schedule: { anchorDate: "2026-01-02", kind: "biweekly" }
            },
            {
                amountCents: 310_000,
                id: ID.samPay,
                name: "Sam salary",
                participantId: ID.sam,
                schedule: { kind: "first" }
            }
        ],
        participants: [
            { id: ID.alex, name: "Alex", sortOrder: 0 },
            { id: ID.sam, name: "Sam", sortOrder: 1 }
        ],
        template: { lines: templateLines() },
        variableExpenses: [
            { accountId: ID.joint, amountCents: 40_000, dueDay: null, id: ID.groceries, name: "Groceries" },
            {
                accountId: ID.savings,
                amountCents: 6000,
                dueDay: { day: 20, kind: "day" },
                id: ID.internet,
                name: "Internet"
            }
        ]
    };
}

/** Returns a template line of the state by id, or throws. */
export function lineById(state: MonthlyBudgetState, id: string): TemplateLine {
    const line = state.template.lines.find((candidate) => candidate.id === id);
    if (!isDefined(line)) {
        throw new Error(`No template line ${id}`);
    }
    return line;
}

/** The nth generated UUID v7 id, for entities created by a spec. */
export function testId(n: number): string {
    return `019b0e2a-ffff-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

/** Returns the state with one fixed expense changed. */
export function withFixedExpense(
    state: MonthlyBudgetState,
    expenseId: string,
    changes: Partial<FixedExpenseState>
): MonthlyBudgetState {
    return {
        ...state,
        fixedExpenses: state.fixedExpenses.map((expense) =>
            expense.id === expenseId ? { ...expense, ...changes } : expense
        )
    };
}

/** Returns the state with Hydro costing `amountCents`, all paid by Alex from his first paycheck (still balanced). */
export function withHydroAmount(state: MonthlyBudgetState, amountCents: number): MonthlyBudgetState {
    const hydro = lineById(state, ID.lineHydro);
    return {
        ...withLine(state, {
            ...hydro,
            contributions: hydro.contributions.map((contribution) =>
                contribution.incomeId === ID.alexPay && contribution.occurrenceIndex === 0
                    ? { ...contribution, amountCents }
                    : contribution
            ),
            shares: hydro.shares.map((share) => (share.participantId === ID.alex ? { ...share, amountCents } : share))
        }),
        fixedExpenses: state.fixedExpenses.map((expense) =>
            expense.id === ID.hydro ? { ...expense, amountCents } : expense
        )
    };
}

/** Returns the state with one income changed. */
export function withIncome(
    state: MonthlyBudgetState,
    incomeId: string,
    changes: Partial<IncomeState>
): MonthlyBudgetState {
    return {
        ...state,
        incomes: state.incomes.map((income) => (income.id === incomeId ? { ...income, ...changes } : income))
    };
}

/** Returns the state with one template line replaced (matched by id). */
export function withLine(state: MonthlyBudgetState, line: TemplateLine): MonthlyBudgetState {
    return {
        ...state,
        template: { lines: state.template.lines.map((candidate) => (candidate.id === line.id ? line : candidate)) }
    };
}

/** Returns the state with Groceries costing `amountCents`, all paid by Sam from his paycheck (still balanced). */
export function withSamGroceries(state: MonthlyBudgetState, amountCents: number): MonthlyBudgetState {
    const groceries = lineById(state, ID.lineGroceries);
    return {
        ...withLine(state, {
            ...groceries,
            contributions: groceries.contributions.map((contribution) =>
                contribution.incomeId === ID.samPay ? { ...contribution, amountCents } : contribution
            ),
            shares: groceries.shares.map((share) =>
                share.participantId === ID.sam ? { ...share, amountCents } : share
            )
        }),
        variableExpenses: state.variableExpenses.map((expense) =>
            expense.id === ID.groceries ? { ...expense, amountCents } : expense
        )
    };
}

/** Returns the state with one variable expense changed. */
export function withVariableExpense(
    state: MonthlyBudgetState,
    expenseId: string,
    changes: Partial<VariableExpenseState>
): MonthlyBudgetState {
    return {
        ...state,
        variableExpenses: state.variableExpenses.map((expense) =>
            expense.id === expenseId ? { ...expense, ...changes } : expense
        )
    };
}

function templateLines(): TemplateLine[] {
    return [
        {
            contributions: [
                { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 0 },
                { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 1 },
                { amountCents: 40_000, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            expenseId: ID.groceries,
            expenseKind: "variable",
            id: ID.lineGroceries,
            shares: [
                { amountCents: 0, participantId: ID.alex },
                { amountCents: 40_000, participantId: ID.sam }
            ]
        },
        {
            contributions: [
                { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 0 },
                { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 1 },
                { amountCents: 60_000, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            expenseId: ID.rent,
            expenseKind: "fixed",
            id: ID.lineRent,
            shares: [
                { amountCents: 60_000, participantId: ID.alex },
                { amountCents: 60_000, participantId: ID.sam }
            ]
        },
        {
            contributions: [
                { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 0 },
                { amountCents: 6000, incomeId: ID.alexPay, occurrenceIndex: 1 },
                { amountCents: 0, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            expenseId: ID.internet,
            expenseKind: "variable",
            id: ID.lineInternet,
            shares: [
                { amountCents: 6000, participantId: ID.alex },
                { amountCents: 0, participantId: ID.sam }
            ]
        },
        {
            contributions: [
                { amountCents: 8000, incomeId: ID.alexPay, occurrenceIndex: 0 },
                { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 1 },
                { amountCents: 0, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            expenseId: ID.hydro,
            expenseKind: "fixed",
            id: ID.lineHydro,
            shares: [
                { amountCents: 8000, participantId: ID.alex },
                { amountCents: 0, participantId: ID.sam }
            ]
        }
    ];
}
