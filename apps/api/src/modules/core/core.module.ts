import { Module } from "@nestjs/common";

import { HouseholdContextModule } from "./households/household-context.module";
import { HouseholdsModule } from "./households/households.module";
import { SettingsModule } from "./settings/settings.module";

/** The core bounded context: households (and the household context) and the layered settings. */
@Module({
    imports: [HouseholdContextModule, HouseholdsModule, SettingsModule]
})
export class CoreModule {}
