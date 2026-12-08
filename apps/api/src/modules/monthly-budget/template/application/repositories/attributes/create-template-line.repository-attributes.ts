import type { EntityId, ExpenseKind } from "@buddy/contracts";

import type { TemplateLineAmountsRepositoryAttributes } from "./template-line-amounts.repository-attributes";

export interface CreateTemplateLineRepositoryAttributes extends TemplateLineAmountsRepositoryAttributes {
    expenseId: EntityId;
    expenseKind: ExpenseKind;
    id: EntityId;
}
