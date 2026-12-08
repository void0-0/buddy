import type { BudgetMonthStatus, Month } from "@buddy/contracts";

import type { BudgetMonth } from "./budget-month.domain";

/** The budget month list, oldest first, and the month the Months page shows by default (`null` without one). */
export class BudgetMonthList {
    public defaultMonth!: Month | null;
    public months!: BudgetMonthSummary[];
}

/** An item of the budget month list. */
export class BudgetMonthSummary {
    public archivedAt!: Date | null;
    public generatedAt!: Date;
    public id!: string;
    public lineCount!: number;
    public month!: Month;
    public paidLineCount!: number;
    public status!: BudgetMonthStatus;
}

/** A budget month with its state on today. */
export class BudgetMonthView {
    public budgetMonth!: BudgetMonth;
    /** Whether "regenerate" is available: not archived and no line paid. */
    public canRegenerate!: boolean;
    public status!: BudgetMonthStatus;
}
