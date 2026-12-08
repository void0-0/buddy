import { monthsToGenerate } from "@buddy/budget-core";
import type { EntityId, Month } from "@buddy/contracts";
import { Inject, Injectable, Logger } from "@nestjs/common";
import type { OnApplicationBootstrap } from "@nestjs/common";
import { SchedulerRegistry } from "@nestjs/schedule";
import { CronJob } from "cron";
import { getHours, getMinutes, parse } from "date-fns";

import { Clock } from "../../../../../common/clock/clock";
import type { Env } from "../../../../../common/config/env.schema";
import { ENV } from "../../../../../common/config/env.token";
import { ActiveHouseholdsReader } from "../../../../../common/household-context/active-households-reader";
import { TemplateInvalidException } from "../../domain/exceptions/template-invalid.exception";
import { BudgetMonthsService } from "../services/budget-months.service";

/** Name of the daily job in the scheduler registry. */
export const BUDGET_MONTH_GENERATION_JOB = "budget-month-generation";

/** date-fns format of `BUDGET_MONTH_JOB_TIME`. */
const JOB_TIME_FORMAT = "HH:mm";

/** What one run did, for each household it worked on. */
export interface BudgetMonthGenerationReport {
    readonly archived: number;
    readonly failedHouseholds: EntityId[];
    readonly generated: number;
    /** Households whose template is invalid: their months are not generated (the web app shows a banner). */
    readonly invalidTemplates: EntityId[];
}

type JobEnv = Pick<Env, "BUDGET_MONTH_JOB_TIME" | "BUDGET_MONTH_LEAD_DAYS" | "TZ">;

/**
 * The budget month job: every day at `BUDGET_MONTH_JOB_TIME` in `TZ`, and once at startup (after the migrations,
 * without delaying the API), for each active household:
 * 1. stores `archivedAt` on the past budget months whose lines are all paid;
 * 2. generates the months `@buddy/budget-core` `monthsToGenerate` names when missing: the current month, and the next
 *    one once it starts in at most `BUDGET_MONTH_LEAD_DAYS` days.
 *
 * It is idempotent (existing budget months are left as they are). An invalid template is logged and skipped: the web
 * app shows the banner, and the next run tries again. A household that fails never stops the others.
 */
@Injectable()
export class BudgetMonthGenerationTask implements OnApplicationBootstrap {
    private readonly logger = new Logger(BudgetMonthGenerationTask.name);
    private running = false;

    constructor(
        private readonly budgetMonthsService: BudgetMonthsService,
        private readonly activeHouseholdsReader: ActiveHouseholdsReader,
        private readonly schedulerRegistry: SchedulerRegistry,
        private readonly clock: Clock,
        @Inject(ENV) private readonly env: JobEnv
    ) {}

    /**
     * Schedules the daily run, then starts one run without waiting for it, so the API listens right away (the
     * migrations ran in `onModuleInit`; `run` never throws and skips a run while another is in progress).
     */
    public onApplicationBootstrap(): void {
        this.schedule();
        void this.run();
    }

    /**
     * Runs the job for every active household. A run that starts while the previous one is still running is skipped.
     * Never throws: failures are logged.
     */
    public async run(): Promise<BudgetMonthGenerationReport | null> {
        if (this.running) {
            this.logger.warn("The previous budget month run is still running: this run is skipped");
            return null;
        }
        this.running = true;
        try {
            return await this.runForActiveHouseholds();
        } catch (error) {
            this.logger.error("The budget month run failed", error instanceof Error ? error.stack : String(error));
            return null;
        } finally {
            this.running = false;
        }
    }

    private async runForActiveHouseholds(): Promise<BudgetMonthGenerationReport> {
        const months = monthsToGenerate(this.clock.today(), this.env.BUDGET_MONTH_LEAD_DAYS);
        const householdIds = await this.activeHouseholdsReader.listActiveIds();
        const report = {
            archived: 0,
            failedHouseholds: [] as EntityId[],
            generated: 0,
            invalidTemplates: [] as EntityId[]
        };

        for (const householdId of householdIds) {
            try {
                const result = await this.runForHousehold(householdId, months);
                report.archived += result.archived;
                report.generated += result.generated;
                if (result.invalidTemplate) {
                    report.invalidTemplates.push(householdId);
                }
            } catch (error) {
                report.failedHouseholds.push(householdId);
                this.logger.error(
                    `The budget month run failed for household ${householdId}`,
                    error instanceof Error ? error.stack : String(error)
                );
            }
        }

        this.logger.log(
            `Budget month run for ${months.join(", ")}: ${String(householdIds.length)} households, ` +
                `${String(report.generated)} generated, ${String(report.archived)} archived, ` +
                `${String(report.invalidTemplates.length)} invalid templates, ` +
                `${String(report.failedHouseholds.length)} failed`
        );
        return report;
    }

    /** Archives, then generates, for one household; resolves what it did. */
    private async runForHousehold(
        householdId: EntityId,
        months: readonly Month[]
    ): Promise<{ archived: number; generated: number; invalidTemplate: boolean }> {
        const archived = await this.budgetMonthsService.archiveCompleted(householdId);
        let generated = 0;
        for (const month of months) {
            try {
                if (await this.budgetMonthsService.generateIfMissing(householdId, month)) {
                    generated++;
                }
            } catch (error) {
                if (error instanceof TemplateInvalidException) {
                    this.logger.warn(
                        `Budget month ${month} of household ${householdId} not generated: the template is invalid ` +
                            `(${String(error.errors.length)} errors)`
                    );
                    return { archived: archived.length, generated, invalidTemplate: true };
                }
                throw error;
            }
        }
        return { archived: archived.length, generated, invalidTemplate: false };
    }

    /** Registers the daily run at `BUDGET_MONTH_JOB_TIME`, in `TZ`. */
    private schedule(): void {
        // `HH:mm`, validated by the environment schema; only the hours and minutes are read.
        const time = parse(this.env.BUDGET_MONTH_JOB_TIME, JOB_TIME_FORMAT, new Date(0));
        const job = CronJob.from({
            cronTime: `0 ${String(getMinutes(time))} ${String(getHours(time))} * * *`,
            onTick: async () => {
                await this.run();
            },
            start: true,
            timeZone: this.env.TZ
        });
        this.schedulerRegistry.addCronJob(BUDGET_MONTH_GENERATION_JOB, job);
    }
}
