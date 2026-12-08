import type { EntityId, RealtimeAction, TemplateLine } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { transformToDomain } from "../../../../../common/persistence/transform-to-domain";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { MonthlyBudgetResourcesReader } from "../../../shared/application/ports/monthly-budget-resources-reader";
import type { MonthlyBudgetResources } from "../../../shared/application/ports/monthly-budget-resources-reader";
import { reconcileStoredLines } from "../../../shared/domain/template-view";
import { Template } from "../../domain/template.domain";
import type { CreateTemplateLineRepositoryAttributes } from "../repositories/attributes/create-template-line.repository-attributes";
import type { TemplateLineAmountsRepositoryAttributes } from "../repositories/attributes/template-line-amounts.repository-attributes";
import { TemplateRepository } from "../repositories/template.repository";

/** The template of a household, locked for a change, with the resources it was brought in step with. */
export interface LockedTemplate {
    readonly resources: MonthlyBudgetResources;
    /** The version before this transaction changed anything: the one a client must have read. */
    readonly storedVersion: number;
    /** The template: lines in template order, in step with the resources, `version` as of now. */
    readonly template: Template;
}

/**
 * Writes the template of a household inside a transaction the caller opened, after it locked the household
 * (`lockWritable`). Every change goes through {@link lockForWrite} (the template row read `FOR UPDATE`, so changes to
 * one template run one at a time), and ends with {@link saveVersion}, which increments `version` and pushes it to the
 * household room after the commit.
 */
@Injectable()
export class TemplateWriter {
    private readonly changedTemplates = new WeakMap<DatabaseTransactions, Set<EntityId>>();

    constructor(
        private readonly templateRepository: TemplateRepository,
        private readonly resourcesReader: MonthlyBudgetResourcesReader,
        private readonly realtimeEventPublisher: RealtimeEventPublisher,
        private readonly idGenerator: IdGenerator
    ) {}

    /**
     * Locks the template of the household `FOR UPDATE` and reads the resources. A missing template is created (version
     * 0, one line per expense, every amount 0, pushed as created). An expense without a line gets one, which counts as
     * a change (new version).
     */
    public async lockForWrite(householdId: EntityId, transaction: DatabaseTransactions): Promise<LockedTemplate> {
        const stored = await this.templateRepository.findByHouseholdId(householdId, {
            lock: RowLock.Update,
            transaction
        });
        const resources = await this.resourcesReader.read(householdId, { transaction });
        const createLineId = (): string => this.idGenerator.generate();

        if (!isDefined(stored)) {
            const template = transformToDomain(Template, {
                householdId,
                id: this.idGenerator.generate(),
                lines: reconcileStoredLines([], resources, createLineId).lines,
                version: 0
            });
            await this.templateRepository.create(
                { householdId, id: template.id, version: template.version },
                { transaction }
            );
            await this.templateRepository.createLines(
                householdId,
                template.id,
                template.lines.map((line) => this.toAttributes(line)),
                {
                    transaction
                }
            );
            // The creation is this transaction's change of the template: a later change in it keeps version 0.
            this.changedIn(transaction).add(template.id);
            this.publish("created", template, transaction);
            return { resources, storedVersion: template.version, template };
        }

        const storedVersion = stored.version;
        const { added, lines } = reconcileStoredLines(stored.lines, resources, createLineId);
        const template = transformToDomain(Template, {
            householdId: stored.householdId,
            id: stored.id,
            lines,
            version: stored.version
        });
        if (added.length > 0) {
            await this.templateRepository.createLines(
                householdId,
                template.id,
                added.map((line) => this.toAttributes(line)),
                {
                    transaction
                }
            );
            await this.saveVersion(template, transaction);
        }
        return { resources, storedVersion, template };
    }

    /**
     * Records a change of the locked template: increments its `version` (in `template` too) and pushes it to the
     * household room after the commit, so open editors reload it. A transaction changes the version once, whatever the
     * number of changes it makes (a `PUT` that also adds a missing line, a participant deletion that drops shares and
     * contributions): later calls in the same transaction find the version already incremented.
     */
    public async saveVersion(template: Template, transaction: DatabaseTransactions): Promise<void> {
        const changed = this.changedIn(transaction);
        if (changed.has(template.id)) {
            return;
        }
        changed.add(template.id);
        template.version += 1;
        await this.templateRepository.updateVersion(template.householdId, template.id, template.version, {
            transaction
        });
        this.publish("updated", template, transaction);
    }

    /** The shares and contributions of a line, as rows to create (each with a new id). */
    public toAmounts(line: Pick<TemplateLine, "contributions" | "shares">): TemplateLineAmountsRepositoryAttributes {
        return {
            contributions: line.contributions.map((contribution) => ({
                ...contribution,
                id: this.idGenerator.generate()
            })),
            shares: line.shares.map((share) => ({ ...share, id: this.idGenerator.generate() }))
        };
    }

    /** The templates this transaction already changed (each run of a unit of work has its own transaction). */
    private changedIn(transaction: DatabaseTransactions): Set<EntityId> {
        let changed = this.changedTemplates.get(transaction);
        if (!isDefined(changed)) {
            changed = new Set();
            this.changedTemplates.set(transaction, changed);
        }
        return changed;
    }

    private publish(action: RealtimeAction, template: Template, transaction: DatabaseTransactions): void {
        this.realtimeEventPublisher.publish(
            {
                action,
                entity: "template",
                householdId: template.householdId,
                id: template.id,
                version: template.version
            },
            transaction
        );
    }

    private toAttributes(line: TemplateLine): CreateTemplateLineRepositoryAttributes {
        return { ...this.toAmounts(line), expenseId: line.expenseId, expenseKind: line.expenseKind, id: line.id };
    }
}
