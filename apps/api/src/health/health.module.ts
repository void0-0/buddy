import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { HealthProbe } from "./health-probe.model";
import { HealthController } from "./health.controller";
import { HealthService } from "./health.service";

@Module({
    imports: [SequelizeModule.forFeature([HealthProbe])],
    controllers: [HealthController],
    providers: [HealthService]
})
export class HealthModule {}
