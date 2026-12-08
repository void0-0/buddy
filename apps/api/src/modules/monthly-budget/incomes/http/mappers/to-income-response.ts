import type { Income as IncomeResponse } from "@buddy/contracts";

import type { Income } from "../../domain/income.domain";

export function toIncomeResponse(income: Income): IncomeResponse {
    return {
        amountCents: income.amountCents,
        householdId: income.householdId,
        id: income.id,
        name: income.name,
        participantId: income.participantId,
        schedule: income.schedule
    };
}
