import { dayOfMonthRuleSchema } from "@buddy/contracts";
import { arePropertiesDefined, isDefined } from "@recursyve/nice-ts-utils";

import { parseJsonColumn } from "../../../../../../common/persistence/parse-json-column";
import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { VariableExpense } from "../../../domain/variable-expense.domain";
import type { SequelizeVariableExpense } from "../models/variable-expense.model";

export function sequelizeToVariableExpenseDomain(model: SequelizeVariableExpense): VariableExpense {
    if (!arePropertiesDefined(model, "accountId", "amountCents", "householdId", "id", "name")) {
        throw new UnableToTransformToDomainException("A variable expense row lacks a required column");
    }

    return transformToDomain(VariableExpense, {
        accountId: model.accountId,
        amountCents: model.amountCents,
        dueDay: isDefined(model.dueDay)
            ? parseJsonColumn(dayOfMonthRuleSchema, model.dueDay, "variable_expenses.due_day")
            : null,
        householdId: model.householdId,
        id: model.id,
        name: model.name
    });
}
