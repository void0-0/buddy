import { arePropertiesDefined } from "@recursyve/nice-ts-utils";

import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Account } from "../../../domain/account.domain";
import type { SequelizeAccount } from "../models/account.model";

export function sequelizeToAccountDomain(model: SequelizeAccount): Account {
    if (!arePropertiesDefined(model, "householdId", "id", "name")) {
        throw new UnableToTransformToDomainException("An account row lacks a required column");
    }

    return transformToDomain(Account, {
        householdId: model.householdId,
        id: model.id,
        name: model.name,
        note: model.note ?? null
    });
}
