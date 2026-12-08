import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { HouseholdRoomAccess } from "../../../../../realtime/household-room-access";
import { HouseholdRepository } from "../../application/repositories/household.repository";

/** {@link HouseholdRoomAccess} adapter: any existing household can be followed, archived ones included. */
@Injectable()
export class HouseholdRepositoryRoomAccess extends HouseholdRoomAccess {
    constructor(private readonly householdRepository: HouseholdRepository) {
        super();
    }

    public async canJoin(householdId: EntityId): Promise<boolean> {
        return isDefined(await this.householdRepository.findById(householdId));
    }
}
