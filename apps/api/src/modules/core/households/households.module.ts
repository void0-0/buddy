import { Module } from "@nestjs/common";

import { HouseholdsService } from "./application/services/households.service";
import { HouseholdsController } from "./http/households.controller";
import { SequelizeHouseholdsModule } from "./infrastructure/sequelize/sequelize-households.module";

@Module({
    imports: [SequelizeHouseholdsModule],
    controllers: [HouseholdsController],
    providers: [HouseholdsService],
    exports: [HouseholdsService]
})
export class HouseholdsModule {}
