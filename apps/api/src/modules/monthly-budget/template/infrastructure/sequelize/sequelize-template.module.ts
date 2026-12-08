import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { TemplateRepository } from "../../application/repositories/template.repository";
import { SequelizeTemplateContribution } from "./models/template-contribution.model";
import { SequelizeTemplateLine } from "./models/template-line.model";
import { SequelizeTemplateShare } from "./models/template-share.model";
import { SequelizeTemplate } from "./models/template.model";
import { SequelizeTemplateRepository } from "./repositories/sequelize-template.repository";

@Module({
    imports: [
        SequelizeModule.forFeature([
            SequelizeTemplate,
            SequelizeTemplateLine,
            SequelizeTemplateShare,
            SequelizeTemplateContribution
        ])
    ],
    providers: [{ provide: TemplateRepository, useClass: SequelizeTemplateRepository }],
    exports: [TemplateRepository]
})
export class SequelizeTemplateModule {}
