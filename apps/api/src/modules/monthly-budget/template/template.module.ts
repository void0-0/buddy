import { Module } from "@nestjs/common";

import { TemplateStateReader } from "../shared/application/ports/template-state-reader";
import { TemplateWriteLock } from "../shared/application/ports/template-write-lock";
import { MonthlyBudgetSharedModule } from "../shared/monthly-budget-shared.module";
import { TemplateRoundingApplier } from "./application/services/template-rounding-applier.service";
import { TemplateSyncService } from "./application/services/template-sync.service";
import { TemplateWriter } from "./application/services/template-writer.service";
import { TemplateService } from "./application/services/template.service";
import { TemplateController } from "./http/template.controller";
import { SequelizeTemplateModule } from "./infrastructure/sequelize/sequelize-template.module";
import { RepositoryTemplateStateReader } from "./infrastructure/state/repository-template-state-reader";
import { WriterTemplateWriteLock } from "./infrastructure/state/writer-template-write-lock";

/**
 * The template of the monthly budget: the amounts each participant pays for each expense, and the paychecks that fund
 * them. It follows the expenses, incomes and participants through the registries of the shared module and of
 * `common/household-resources`, reads them through the `MonthlyBudgetResourcesReader` port (bound by the global state
 * module), writes its part of a rounding rewrite (`MonthlyBudgetRoundingAppliers`), and exports the
 * `TemplateStateReader` the state module reads the stored template with and the `TemplateWriteLock` the rounding
 * rewriter locks it with.
 */
@Module({
    imports: [SequelizeTemplateModule, MonthlyBudgetSharedModule],
    controllers: [TemplateController],
    providers: [
        TemplateRoundingApplier,
        TemplateService,
        TemplateSyncService,
        TemplateWriter,
        { provide: TemplateStateReader, useClass: RepositoryTemplateStateReader },
        { provide: TemplateWriteLock, useClass: WriterTemplateWriteLock }
    ],
    exports: [TemplateStateReader, TemplateWriteLock]
})
export class TemplateModule {}
