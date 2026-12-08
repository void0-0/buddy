import { incomeScheduleSchema } from "@buddy/contracts";
import { arePropertiesDefined } from "@recursyve/nice-ts-utils";

import { parseJsonColumn } from "../../../../../../common/persistence/parse-json-column";
import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Income } from "../../../domain/income.domain";
import type { SequelizeIncome } from "../models/income.model";

export function sequelizeToIncomeDomain(model: SequelizeIncome): Income {
    if (!arePropertiesDefined(model, "amountCents", "householdId", "id", "name", "participantId", "schedule")) {
        throw new UnableToTransformToDomainException("An income row lacks a required column");
    }

    return transformToDomain(Income, {
        amountCents: model.amountCents,
        householdId: model.householdId,
        id: model.id,
        name: model.name,
        participantId: model.participantId,
        schedule: parseJsonColumn(incomeScheduleSchema, model.schedule, "incomes.schedule")
    });
}
