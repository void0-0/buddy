import { isoDateSchema, monthSchema } from "@buddy/contracts";
import { arePropertiesDefined, isDefined } from "@recursyve/nice-ts-utils";
import { type } from "arktype";

import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import {
    BudgetMonth,
    BudgetMonthLine,
    BudgetMonthOverview,
    BudgetMonthPaycheck
} from "../../../domain/budget-month.domain";
import type { SequelizeBudgetMonthLine } from "../models/budget-month-line.model";
import type { SequelizeBudgetMonthPaycheck } from "../models/budget-month-paycheck.model";
import type { SequelizeBudgetMonth } from "../models/budget-month.model";

/** The rows of a budget month: the month, its paychecks and their lines. */
export interface SequelizeBudgetMonthRows {
    readonly budgetMonth: SequelizeBudgetMonth;
    readonly lines: readonly SequelizeBudgetMonthLine[];
    readonly paychecks: readonly SequelizeBudgetMonthPaycheck[];
}

export function sequelizeToBudgetMonthDomain(rows: SequelizeBudgetMonthRows): BudgetMonth {
    const { budgetMonth } = rows;
    if (!arePropertiesDefined(budgetMonth, "generatedAt", "householdId", "id", "month")) {
        throw new UnableToTransformToDomainException("A budget month row lacks a required column");
    }

    return transformToDomain(BudgetMonth, {
        archivedAt: budgetMonth.archivedAt ?? null,
        generatedAt: budgetMonth.generatedAt,
        householdId: budgetMonth.householdId,
        id: budgetMonth.id,
        month: parseColumn(monthSchema, budgetMonth.month, "budget_months.month"),
        paychecks: rows.paychecks.map((paycheck) =>
            toPaycheck(
                paycheck,
                rows.lines.filter((line) => line.paycheckId === paycheck.id)
            )
        )
    });
}

/** A budget month row and the paid flags of its lines, for the list. */
export function sequelizeToBudgetMonthOverview(
    budgetMonth: SequelizeBudgetMonth,
    lines: readonly Pick<SequelizeBudgetMonthLine, "id" | "paid">[]
): BudgetMonthOverview {
    if (!arePropertiesDefined(budgetMonth, "generatedAt", "id", "month")) {
        throw new UnableToTransformToDomainException("A budget month row lacks a required column");
    }

    return transformToDomain(BudgetMonthOverview, {
        archivedAt: budgetMonth.archivedAt ?? null,
        generatedAt: budgetMonth.generatedAt,
        id: budgetMonth.id,
        lines: lines.map(({ id, paid }) => ({ id, paid })),
        month: parseColumn(monthSchema, budgetMonth.month, "budget_months.month")
    });
}

/** Validates a column read from the database against its contracts schema. */
function parseColumn<S extends type.Any>(schema: S, value: unknown, column: string): S["infer"] {
    const parsed: unknown = schema(value);
    if (parsed instanceof type.errors) {
        throw new UnableToTransformToDomainException(`Invalid column ${column}: ${parsed.summary}`);
    }
    return parsed;
}

function toLine(model: SequelizeBudgetMonthLine): BudgetMonthLine {
    if (!arePropertiesDefined(model, "accountName", "amountCents", "expenseName", "id", "paid", "sortOrder")) {
        throw new UnableToTransformToDomainException("A budget month line row lacks a required column");
    }

    return transformToDomain(BudgetMonthLine, {
        accountName: model.accountName,
        amountCents: model.amountCents,
        dueDate: isDefined(model.dueDate)
            ? parseColumn(isoDateSchema, model.dueDate, "budget_month_lines.due_date")
            : null,
        expenseName: model.expenseName,
        id: model.id,
        paid: model.paid,
        paidAt: model.paidAt ?? null,
        sortOrder: model.sortOrder
    });
}

function toPaycheck(
    model: SequelizeBudgetMonthPaycheck,
    lines: readonly SequelizeBudgetMonthLine[]
): BudgetMonthPaycheck {
    if (
        !arePropertiesDefined(
            model,
            "amountCents",
            "date",
            "id",
            "incomeName",
            "isSurplus",
            "participantName",
            "sortOrder"
        )
    ) {
        throw new UnableToTransformToDomainException("A budget month paycheck row lacks a required column");
    }

    return transformToDomain(BudgetMonthPaycheck, {
        amountCents: model.amountCents,
        date: parseColumn(isoDateSchema, model.date, "budget_month_paychecks.date"),
        id: model.id,
        incomeName: model.incomeName,
        isSurplus: model.isSurplus,
        lines: lines.map(toLine),
        participantName: model.participantName,
        sortOrder: model.sortOrder
    });
}
