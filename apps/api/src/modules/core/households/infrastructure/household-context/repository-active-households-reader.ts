import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import { ActiveHouseholdsReader } from "../../../../../common/household-context/active-households-reader";
import { HouseholdRepository } from "../../application/repositories/household.repository";

/** {@link ActiveHouseholdsReader} adapter on the households repository. */
@Injectable()
export class RepositoryActiveHouseholdsReader extends ActiveHouseholdsReader {
    constructor(private readonly householdRepository: HouseholdRepository) {
        super();
    }

    public async listActiveIds(): Promise<EntityId[]> {
        const households = await this.householdRepository.findAllActive();
        return households.map((household) => household.id);
    }
}
