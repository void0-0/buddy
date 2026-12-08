import { Module } from "@nestjs/common";

import { AccountsModule } from "./accounts/accounts.module";
import { ParticipantsModule } from "./participants/participants.module";

/** The household bounded context: the participants and accounts of each household. */
@Module({
    imports: [ParticipantsModule, AccountsModule]
})
export class HouseholdModule {}
