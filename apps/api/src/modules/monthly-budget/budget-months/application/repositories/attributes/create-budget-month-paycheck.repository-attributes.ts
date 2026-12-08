import type { EntityId, IsoDate } from "@buddy/contracts";

/** A generated transfer to store, unpaid. */
export interface CreateBudgetMonthLineRepositoryAttributes {
    accountName: string;
    amountCents: number;
    dueDate: IsoDate | null;
    expenseName: string;
    id: EntityId;
    sortOrder: number;
}

/** A generated paycheck to store, with its transfers. */
export interface CreateBudgetMonthPaycheckRepositoryAttributes {
    amountCents: number;
    date: IsoDate;
    id: EntityId;
    incomeName: string;
    isSurplus: boolean;
    lines: CreateBudgetMonthLineRepositoryAttributes[];
    participantName: string;
    sortOrder: number;
}
