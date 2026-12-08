import { arePropertiesDefined } from "@recursyve/nice-ts-utils";

import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Household } from "../../../domain/household.domain";
import type { SequelizeHousehold } from "../models/household.model";

export function sequelizeToHouseholdDomain(model: SequelizeHousehold): Household {
    if (!arePropertiesDefined(model, "id", "name")) {
        throw new UnableToTransformToDomainException("A household row lacks its id or name");
    }

    return transformToDomain(Household, {
        archivedAt: model.archivedAt ?? null,
        id: model.id,
        name: model.name
    });
}
