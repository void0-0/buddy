import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { HouseholdRepository } from "../../application/repositories/household.repository";
import { SequelizeHousehold } from "./models/household.model";
import { SequelizeHouseholdRepository } from "./repositories/sequelize-household.repository";

@Module({
    imports: [SequelizeModule.forFeature([SequelizeHousehold])],
    providers: [{ provide: HouseholdRepository, useClass: SequelizeHouseholdRepository }],
    exports: [HouseholdRepository]
})
export class SequelizeHouseholdsModule {}
