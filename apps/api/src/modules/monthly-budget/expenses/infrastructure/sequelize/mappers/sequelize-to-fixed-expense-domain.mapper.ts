import { dayOfMonthRuleSchema } from "@buddy/contracts";
import { arePropertiesDefined } from "@recursyve/nice-ts-utils";

import { parseJsonColumn } from "../../../../../../common/persistence/parse-json-column";
import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { FixedExpense } from "../../../domain/fixed-expense.domain";
import type { SequelizeFixedExpense } from "../models/fixed-expense.model";

export function sequelizeToFixedExpenseDomain(model: SequelizeFixedExpense): FixedExpense {
    if (!arePropertiesDefined(model, "accountId", "amountCents", "dueDay", "householdId", "id", "name")) {
        throw new UnableToTransformToDomainException("A fixed expense row lacks a required column");
    }

    return transformToDomain(FixedExpense, {
        accountId: model.accountId,
        amountCents: model.amountCents,
        dueDay: parseJsonColumn(dayOfMonthRuleSchema, model.dueDay, "fixed_expenses.due_day"),
        householdId: model.householdId,
        id: model.id,
        name: model.name
    });
}
