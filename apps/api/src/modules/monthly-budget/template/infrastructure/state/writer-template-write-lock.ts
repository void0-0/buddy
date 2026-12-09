import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { TemplateWriteLock } from "../../../shared/application/ports/template-write-lock";
import { TemplateWriter } from "../../application/services/template-writer.service";

/** {@link TemplateWriteLock} adapter on {@link TemplateWriter.lockForWrite}. */
@Injectable()
export class WriterTemplateWriteLock extends TemplateWriteLock {
    constructor(private readonly templateWriter: TemplateWriter) {
        super();
    }

    public async lockForWrite(householdId: EntityId, transaction: DatabaseTransactions): Promise<void> {
        await this.templateWriter.lockForWrite(householdId, transaction);
    }
}
