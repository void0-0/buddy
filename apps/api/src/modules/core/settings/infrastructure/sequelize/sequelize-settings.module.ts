import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { SettingsRepository } from "../../application/repositories/settings.repository";
import { SequelizeSetting } from "./models/setting.model";
import { SequelizeSettingsRepository } from "./repositories/sequelize-settings.repository";

@Module({
    imports: [SequelizeModule.forFeature([SequelizeSetting])],
    providers: [{ provide: SettingsRepository, useClass: SequelizeSettingsRepository }],
    exports: [SettingsRepository]
})
export class SequelizeSettingsModule {}
