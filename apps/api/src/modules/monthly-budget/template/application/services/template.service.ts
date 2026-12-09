import { autoBalance, validateTemplate } from "@buddy/budget-core";
import type { AutoBalanceProposal, AutoBalanceRequest, EntityId, UpdateTemplateRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { HouseholdContext } from "../../../../../common/household-context/household-context";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { transformToDomain } from "../../../../../common/persistence/transform-to-domain";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MonthlyBudgetResourcesReader } from "../../../shared/application/ports/monthly-budget-resources-reader";
import type { MonthlyBudgetResources } from "../../../shared/application/ports/monthly-budget-resources-reader";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import { hasMissingLines, templateView } from "../../../shared/domain/template-view";
import { assertChangedAmountsRounded } from "../../domain/assert-changed-amounts-rounded";
import { applyTemplateUpdate, checkTemplateUpdate, isTemplateUpdateRefused } from "../../domain/check-template-update";
import { TemplateUpdateInvalidException } from "../../domain/exceptions/template-update-invalid.exception";
import { TemplateVersionConflictException } from "../../domain/exceptions/template-version-conflict.exception";
import { TemplateSnapshot } from "../../domain/template-snapshot.domain";
import type { Template } from "../../domain/template.domain";
import { TemplateRepository } from "../repositories/template.repository";
import { TemplateWriter } from "./template-writer.service";

/**
 * Use cases of the template of a household: read it (created lazily), save the amounts the user entered (optimistic
 * lock on `version`), and draft amounts with auto-balance (a proposal, never saved). The template is always answered in
 * step with the household's resources, with its validation under the effective rounding.
 */
@Injectable()
export class TemplateService {
    constructor(
        private readonly templateRepository: TemplateRepository,
        private readonly templateWriter: TemplateWriter,
        private readonly resourcesReader: MonthlyBudgetResourcesReader,
        private readonly roundingService: MonthlyBudgetRoundingService,
        private readonly householdContextResolver: HouseholdContextResolver,
        private readonly transactionsFactory: DatabaseTransactionsFactory
    ) {}

    /**
     * Drafts template amounts for one line or every line (`@buddy/budget-core` `autoBalance`, in units of the
     * effective rounding step). Nothing is saved: applying the proposal is a `PUT` of its lines. Lines that cannot be
     * balanced are left out, with an issue saying why.
     */
    public async autoBalance(householdId: EntityId, request: AutoBalanceRequest): Promise<AutoBalanceProposal> {
        const { resources, stored } = await this.readStored(householdId);
        const lines = templateView(stored?.lines ?? [], resources);
        return autoBalance(
            { ...resources, template: { lines } },
            request,
            await this.roundingService.effectiveRounding(householdId)
        );
    }

    /**
     * The template of the household. On an active household, a missing template is created (and an expense without a
     * line gets one); an archived household is read-only, so it is answered as stored.
     */
    public async get(household: HouseholdContext): Promise<TemplateSnapshot> {
        const { resources, stored } = await this.readStored(household.id);
        if (!household.archived && (!isDefined(stored) || hasMissingLines(stored.lines, resources))) {
            return this.transactionsFactory.spawn(async (transaction) => {
                await this.householdContextResolver.lockWritable(household.id, transaction);
                const { resources: locked, template } = await this.templateWriter.lockForWrite(
                    household.id,
                    transaction
                );
                return this.snapshot(template, locked, { lock: RowLock.Share, transaction });
            });
        }

        const lines = templateView(stored?.lines ?? [], resources);
        return this.snapshot({ householdId: household.id, lines, version: stored?.version ?? 0 }, resources);
    }

    /**
     * Saves the amounts of the listed lines: each line has its shares and contributions replaced; lines not listed are
     * unchanged (rows are updated in place). `request.version` must be the stored version (otherwise
     * `TEMPLATE_VERSION_CONFLICT`, with the stored one), and the lines must refer to what the template plans (otherwise `TEMPLATE_UPDATE_INVALID`).
     * Each share or contribution whose amount changes must be a multiple of the household's effective rounding step,
     * read `FOR SHARE` (otherwise `AMOUNT_NOT_ROUNDED`); an amount left as stored is accepted as it is. An unbalanced
     * template is saved: its validation reports it, and it only blocks the budget month generation.
     */
    public async update(householdId: EntityId, request: UpdateTemplateRequest): Promise<TemplateSnapshot> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const { resources, storedVersion, template } = await this.templateWriter.lockForWrite(
                householdId,
                transaction
            );
            if (request.version !== storedVersion) {
                throw new TemplateVersionConflictException(storedVersion);
            }

            const check = checkTemplateUpdate(request.lines, template.lines, resources);
            if (isTemplateUpdateRefused(check)) {
                throw new TemplateUpdateInvalidException(check);
            }
            const lockedRead = { lock: RowLock.Share, transaction };
            const rounding = await this.roundingService.effectiveRounding(householdId, lockedRead);
            assertChangedAmountsRounded(request.lines, template.lines, rounding);

            const updatedIds = new Set(request.lines.map((line) => line.id));
            template.lines = templateView(applyTemplateUpdate(template.lines, request.lines), resources);
            for (const line of template.lines.filter((candidate) => updatedIds.has(candidate.id))) {
                await this.templateRepository.syncLineAmounts(
                    householdId,
                    line.id,
                    this.templateWriter.toAmounts(line),
                    { transaction }
                );
            }
            await this.templateWriter.saveVersion(template, transaction);
            return this.snapshot(template, resources, lockedRead);
        });
    }

    /**
     * The resources and the stored template, read in one transaction so both come from the same snapshot (MySQL
     * repeatable read).
     */
    private async readStored(
        householdId: EntityId
    ): Promise<{ resources: MonthlyBudgetResources; stored: Template | null }> {
        return this.transactionsFactory.spawn(async (transaction) => {
            const resources = await this.resourcesReader.read(householdId, { transaction });
            const stored = await this.templateRepository.findByHouseholdId(householdId, { transaction });
            return { resources, stored };
        });
    }

    private async snapshot(
        template: Pick<Template, "householdId" | "lines" | "version">,
        resources: MonthlyBudgetResources,
        options: LockingRepositoryOptions = {}
    ): Promise<TemplateSnapshot> {
        const rounding = await this.roundingService.effectiveRounding(template.householdId, options);
        return transformToDomain(TemplateSnapshot, {
            householdId: template.householdId,
            lines: template.lines,
            validation: validateTemplate({ ...resources, template: { lines: template.lines } }, rounding),
            version: template.version
        });
    }
}
