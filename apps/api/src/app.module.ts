import { Module } from "@nestjs/common";

import { ConfigModule } from "./common/config/config.module";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";
import { RealtimeModule } from "./realtime/realtime.module";

@Module({
    imports: [ConfigModule, DatabaseModule, HealthModule, RealtimeModule]
})
export class AppModule {}
