import { Global, Module } from "@nestjs/common";

import { AccountDeletionChecks } from "../../common/household-resources/account-deletion-checks";
import { AccountLookup } from "../../common/household-resources/account-lookup";
import { ParticipantDeletionCascade } from "../../common/household-resources/participant-deletion-cascade";
import { ParticipantLookup } from "../../common/household-resources/participant-lookup";
import { AccountRepositoryLookup } from "./accounts/infrastructure/household-resources/account-repository-lookup";
import { SequelizeAccountsModule } from "./accounts/infrastructure/sequelize/sequelize-accounts.module";
import { ParticipantRepositoryLookup } from "./participants/infrastructure/household-resources/participant-repository-lookup";
import { SequelizeParticipantsModule } from "./participants/infrastructure/sequelize/sequelize-participants.module";

/**
 * Binds the household resources ports (`common/household-resources`), available everywhere: the
 * {@link ParticipantLookup} and {@link AccountLookup} other modules read participants and accounts through, the
 * {@link ParticipantDeletionCascade} they register their soft deletes with, and the {@link AccountDeletionChecks}
 * that can refuse an account deletion. Modules referring to participants or accounts never import this module's
 * internals.
 */
@Global()
@Module({
    imports: [SequelizeParticipantsModule, SequelizeAccountsModule],
    providers: [
        AccountDeletionChecks,
        ParticipantDeletionCascade,
        { provide: AccountLookup, useClass: AccountRepositoryLookup },
        { provide: ParticipantLookup, useClass: ParticipantRepositoryLookup }
    ],
    exports: [AccountDeletionChecks, AccountLookup, ParticipantDeletionCascade, ParticipantLookup]
})
export class HouseholdResourcesModule {}
