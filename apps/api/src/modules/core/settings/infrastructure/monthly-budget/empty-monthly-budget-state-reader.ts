import type { MonthlyBudgetState } from "@buddy/budget-core";
import { Injectable } from "@nestjs/common";

import { MonthlyBudgetStateReader } from "../../application/ports/monthly-budget-state-reader";

/**
 * Provisional {@link MonthlyBudgetStateReader}: an empty state for every household, so every rounding impact preview
 * is empty. Incomes, expenses and the template do not exist yet; the monthly budget module replaces this binding
 * (in `SettingsModule`) with an adapter reading them.
 */
@Injectable()
export class EmptyMonthlyBudgetStateReader extends MonthlyBudgetStateReader {
    public async read(): Promise<MonthlyBudgetState> {
        return Promise.resolve({
            accounts: [],
            fixedExpenses: [],
            incomes: [],
            participants: [],
            template: { lines: [] },
            variableExpenses: []
        });
    }
}
