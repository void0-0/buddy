import type { MonthlyBudgetState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { RepositoryOptions } from "../../../../common/persistence/repository-options";
import { MonthlyBudgetStateReader } from "../../../../common/settings/monthly-budget-state-reader";
import { MonthlyBudgetResourcesReader } from "../../shared/application/ports/monthly-budget-resources-reader";
import { TemplateStateReader } from "../../shared/application/ports/template-state-reader";
import { templateView } from "../../shared/domain/template-view";

/**
 * {@link MonthlyBudgetStateReader} adapter: the household's resources ({@link MonthlyBudgetResourcesReader}) and its
 * stored template ({@link TemplateStateReader}), brought in step with the resources without adding lines.
 */
@Injectable()
export class RepositoryMonthlyBudgetStateReader extends MonthlyBudgetStateReader {
    constructor(
        private readonly resourcesReader: MonthlyBudgetResourcesReader,
        private readonly templateStateReader: TemplateStateReader
    ) {
        super();
    }

    public async read(householdId: EntityId, options: RepositoryOptions = {}): Promise<MonthlyBudgetState> {
        const resources = await this.resourcesReader.read(householdId, options);
        const template = await this.templateStateReader.read(householdId, options);
        return { ...resources, template: { lines: templateView(template.lines, resources) } };
    }
}
