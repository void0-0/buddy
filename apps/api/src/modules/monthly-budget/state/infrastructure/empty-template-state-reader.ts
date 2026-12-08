import type { TemplateState } from "@buddy/budget-core";
import { Injectable } from "@nestjs/common";

import { TemplateStateReader } from "../application/ports/template-state-reader";

/**
 * Provisional {@link TemplateStateReader}: a template without lines for every household. The template domain does not
 * exist yet; it replaces this binding (in `MonthlyBudgetStateModule`) with an adapter reading the stored template.
 */
@Injectable()
export class EmptyTemplateStateReader extends TemplateStateReader {
    public async read(): Promise<TemplateState> {
        return Promise.resolve({ lines: [] });
    }
}
