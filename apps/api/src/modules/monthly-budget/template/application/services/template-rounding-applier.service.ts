import type { MonthlyBudgetRounding } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";
import { TemplateRepository } from "../repositories/template.repository";
import { TemplateWriter } from "./template-writer.service";

/**
 * Writes the template part of a rounding rewrite (registered with {@link MonthlyBudgetRoundingAppliers}): each
 * rewritten line has its shares and contributions brought to the new amounts, and the template gets one new version,
 * pushed to the household room.
 */
@Injectable()
export class TemplateRoundingApplier implements OnModuleInit {
    constructor(
        private readonly templateRepository: TemplateRepository,
        private readonly templateWriter: TemplateWriter,
        private readonly roundingAppliers: MonthlyBudgetRoundingAppliers
    ) {}

    public async apply(
        householdId: EntityId,
        rounding: MonthlyBudgetRounding,
        transaction: DatabaseTransactions
    ): Promise<void> {
        if (rounding.lines.length === 0) {
            return;
        }
        const { template } = await this.templateWriter.lockForWrite(householdId, transaction);
        const rewrites = new Map(rounding.lines.map((line) => [line.lineId, line]));
        template.lines = template.lines.map((line) => {
            const rewrite = rewrites.get(line.id);
            return isDefined(rewrite)
                ? { ...line, contributions: [...rewrite.contributions], shares: [...rewrite.shares] }
                : line;
        });
        for (const line of template.lines.filter((candidate) => rewrites.has(candidate.id))) {
            await this.templateRepository.syncLineAmounts(householdId, line.id, this.templateWriter.toAmounts(line), {
                transaction
            });
        }
        await this.templateWriter.saveVersion(template, transaction);
    }

    public onModuleInit(): void {
        this.roundingAppliers.register(async (householdId, rounding, transaction) =>
            this.apply(householdId, rounding, transaction)
        );
    }
}
