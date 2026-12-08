import type { TemplateState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { RepositoryOptions } from "../../../../../common/persistence/repository-options";
import { TemplateStateReader } from "../../../shared/application/ports/template-state-reader";
import { TemplateRepository } from "../../application/repositories/template.repository";

/** {@link TemplateStateReader} adapter on the template repository: the stored lines, none without a template. */
@Injectable()
export class RepositoryTemplateStateReader extends TemplateStateReader {
    constructor(private readonly templateRepository: TemplateRepository) {
        super();
    }

    public async read(householdId: EntityId, options: RepositoryOptions = {}): Promise<TemplateState> {
        const template = await this.templateRepository.findByHouseholdId(householdId, options);
        return { lines: template?.lines ?? [] };
    }
}
