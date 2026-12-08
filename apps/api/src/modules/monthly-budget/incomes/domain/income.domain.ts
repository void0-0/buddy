import type { EntityId, IncomeSchedule } from "@buddy/contracts";

/**
 * A recurring income of a participant: the amount of one paycheck (`amountCents`, a multiple of the monthly budget's
 * rounding step when written) and when it is paid (`schedule`). Deleting the participant deletes its incomes.
 */
export class Income {
    public amountCents!: number;
    public householdId!: EntityId;
    public id!: EntityId;
    public name!: string;
    public participantId!: EntityId;
    public schedule!: IncomeSchedule;
}
