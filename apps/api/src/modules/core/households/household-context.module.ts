import { Global, Module } from "@nestjs/common";

import { HouseholdContextResolver } from "../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../common/household-context/household-deletion-cascade";
import { HouseholdRoomAccess } from "../../../realtime/household-room-access";
import { HouseholdContextService } from "./application/services/household-context.service";
import { HouseholdRepositoryRoomAccess } from "./infrastructure/realtime/household-repository-room-access";
import { SequelizeHouseholdsModule } from "./infrastructure/sequelize/sequelize-households.module";

/**
 * Binds the household context ports, available everywhere: the {@link HouseholdContextResolver} behind
 * `HouseholdContextGuard` and the write use cases of every household-scoped module, the
 * {@link HouseholdDeletionCascade} modules register their soft deletes with, and the {@link HouseholdRoomAccess} the
 * realtime gateway checks on `household:join`.
 */
@Global()
@Module({
    imports: [SequelizeHouseholdsModule],
    providers: [
        HouseholdContextService,
        HouseholdDeletionCascade,
        { provide: HouseholdContextResolver, useExisting: HouseholdContextService },
        { provide: HouseholdRoomAccess, useClass: HouseholdRepositoryRoomAccess }
    ],
    exports: [HouseholdContextService, HouseholdContextResolver, HouseholdDeletionCascade, HouseholdRoomAccess]
})
export class HouseholdContextModule {}
