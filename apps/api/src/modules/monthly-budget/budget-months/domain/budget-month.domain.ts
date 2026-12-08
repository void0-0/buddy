import type { EntityId, IsoDate, Month } from "@buddy/contracts";

/**
 * The budget of one month of a household: a denormalized snapshot of the template (paychecks sorted by date, lines in
 * template order), generated at `generatedAt`. Only the lines' `paid` changes afterwards. `archivedAt` is set once the
 * month is frozen (read-only).
 */
export class BudgetMonth {
    public archivedAt!: Date | null;
    public generatedAt!: Date;
    public householdId!: EntityId;
    public id!: EntityId;
    public month!: Month;
    public paychecks!: BudgetMonthPaycheck[];
}

/** A transfer to make from a paycheck of a budget month: a snapshot of a template contribution, to tick. */
export class BudgetMonthLine {
    public accountName!: string;
    public amountCents!: number;
    public dueDate!: IsoDate | null;
    public expenseName!: string;
    public id!: EntityId;
    public paid!: boolean;
    public paidAt!: Date | null;
    public sortOrder!: number;
}

/** A budget month as the list reads it: without its paychecks, with whether each line is paid. */
export class BudgetMonthOverview {
    public archivedAt!: Date | null;
    public generatedAt!: Date;
    public id!: EntityId;
    public lines!: { id: EntityId; paid: boolean }[];
    public month!: Month;
}

/** A real paycheck of a budget month, with the transfers it funds (none for a surplus paycheck). */
export class BudgetMonthPaycheck {
    public amountCents!: number;
    public date!: IsoDate;
    public id!: EntityId;
    public incomeName!: string;
    public isSurplus!: boolean;
    public lines!: BudgetMonthLine[];
    public participantName!: string;
    public sortOrder!: number;
}
