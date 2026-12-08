import { Module } from "@nestjs/common";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ScheduleModule } from "@nestjs/schedule";

import { AppConfigModule } from "./app-config/app-config.module";
import { ConfigModule } from "./common/config/config.module";
import { KernelModule } from "./common/kernel.module";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";
import { CoreModule } from "./modules/core/core.module";
import { HouseholdModule } from "./modules/household/household.module";
import { MonthlyBudgetModule } from "./modules/monthly-budget/monthly-budget.module";
import { RealtimeModule } from "./realtime/realtime.module";

@Module({
    imports: [
        ConfigModule,
        EventEmitterModule.forRoot(),
        ScheduleModule.forRoot(),
        KernelModule,
        DatabaseModule,
        RealtimeModule,
        HealthModule,
        AppConfigModule,
        CoreModule,
        HouseholdModule,
        MonthlyBudgetModule
    ]
})
export class AppModule {}
