import { Module } from "@nestjs/common";

import { AccountsModule } from "./accounts/accounts.module";
import { HouseholdResourcesModule } from "./household-resources.module";
import { ParticipantsModule } from "./participants/participants.module";

/**
 * The household bounded context: the participants and accounts of each household, and the global ports other modules
 * read them through (`HouseholdResourcesModule`).
 */
@Module({
    imports: [HouseholdResourcesModule, ParticipantsModule, AccountsModule]
})
export class HouseholdModule {}
