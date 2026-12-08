import { Global, Module } from "@nestjs/common";

import { ActiveHouseholdsReader } from "../../../common/household-context/active-households-reader";
import { HouseholdContextResolver } from "../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../common/household-context/household-deletion-cascade";
import { HouseholdRoomAccess } from "../../../realtime/household-room-access";
import { HouseholdContextService } from "./application/services/household-context.service";
import { RepositoryActiveHouseholdsReader } from "./infrastructure/household-context/repository-active-households-reader";
import { HouseholdRepositoryRoomAccess } from "./infrastructure/realtime/household-repository-room-access";
import { SequelizeHouseholdsModule } from "./infrastructure/sequelize/sequelize-households.module";

/**
 * Binds the household context ports, available everywhere: the {@link HouseholdContextResolver} behind
 * `HouseholdContextGuard` and the write use cases of every household-scoped module, the
 * {@link HouseholdDeletionCascade} modules register their soft deletes with, the {@link HouseholdRoomAccess} the
 * realtime gateway checks on `household:join`, and the {@link ActiveHouseholdsReader} of the jobs.
 */
@Global()
@Module({
    imports: [SequelizeHouseholdsModule],
    providers: [
        HouseholdContextService,
        HouseholdDeletionCascade,
        { provide: HouseholdContextResolver, useExisting: HouseholdContextService },
        { provide: HouseholdRoomAccess, useClass: HouseholdRepositoryRoomAccess },
        { provide: ActiveHouseholdsReader, useClass: RepositoryActiveHouseholdsReader }
    ],
    exports: [
        ActiveHouseholdsReader,
        HouseholdContextService,
        HouseholdContextResolver,
        HouseholdDeletionCascade,
        HouseholdRoomAccess
    ]
})
export class HouseholdContextModule {}
