import type { AccountUsage } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { AccountInUseException } from "./exceptions/account-in-use.exception";
import type { FixedExpense } from "./fixed-expense.domain";
import type { VariableExpense } from "./variable-expense.domain";

/**
 * Throws {@link AccountInUseException} listing the expenses (fixed first, then variable) that still use an account,
 * when there is at least one.
 */
export function assertAccountUnused(
    fixedExpenses: readonly Pick<FixedExpense, "id" | "name">[],
    variableExpenses: readonly Pick<VariableExpense, "id" | "name">[]
): void {
    const usages: AccountUsage[] = [
        ...fixedExpenses.map(({ id, name }): AccountUsage => ({ id, kind: "fixed", name })),
        ...variableExpenses.map(({ id, name }): AccountUsage => ({ id, kind: "variable", name }))
    ];
    const [first, ...others] = usages;
    if (isDefined(first)) {
        throw new AccountInUseException([first, ...others]);
    }
}
