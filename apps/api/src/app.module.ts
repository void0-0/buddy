import { Module } from "@nestjs/common";
import { EventEmitterModule } from "@nestjs/event-emitter";

import { ConfigModule } from "./common/config/config.module";
import { KernelModule } from "./common/kernel.module";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";
import { RealtimeModule } from "./realtime/realtime.module";

@Module({
    imports: [ConfigModule, EventEmitterModule.forRoot(), KernelModule, DatabaseModule, RealtimeModule, HealthModule]
})
export class AppModule {}
