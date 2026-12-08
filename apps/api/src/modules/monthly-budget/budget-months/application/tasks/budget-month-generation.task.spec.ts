import { TZDate } from "@date-fns/tz";
import { SchedulerRegistry } from "@nestjs/schedule";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Clock } from "../../../../../common/clock/clock";
import { ENV } from "../../../../../common/config/env.token";
import { ActiveHouseholdsReader } from "../../../../../common/household-context/active-households-reader";
import { TemplateInvalidException } from "../../domain/exceptions/template-invalid.exception";
import { BudgetMonthsService } from "../services/budget-months.service";
import { BUDGET_MONTH_GENERATION_JOB, BudgetMonthGenerationTask } from "./budget-month-generation.task";

const TORONTO = "America/Toronto";

const FIRST_HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const SECOND_HOUSEHOLD_ID = "019b0e2a-4d5e-7f60-9b7c-8d9e0f1a2b3c";
const THIRD_HOUSEHOLD_ID = "019b0e2a-5e6f-7081-8c9d-0e1f2a3b4c5d";

const ENVIRONMENT = { BUDGET_MONTH_JOB_TIME: "04:30", BUDGET_MONTH_LEAD_DAYS: 3, TZ: TORONTO };

describe("BudgetMonthGenerationTask", () => {
    let task: BudgetMonthGenerationTask;
    let budgetMonths: Mocked<BudgetMonthsService>;
    let households: Mocked<ActiveHouseholdsReader>;
    let scheduler: Mocked<SchedulerRegistry>;
    let today: TZDate;

    async function compile(): Promise<void> {
        const { unit, unitRef } = await TestBed.solitary(BudgetMonthGenerationTask)
            .mock(Clock)
            .final({ now: () => today, today: () => today })
            .mock(ENV)
            .final(ENVIRONMENT)
            .compile();
        task = unit;
        budgetMonths = unitRef.get(BudgetMonthsService);
        households = unitRef.get(ActiveHouseholdsReader);
        scheduler = unitRef.get(SchedulerRegistry);
        households.listActiveIds.mockResolvedValue([FIRST_HOUSEHOLD_ID]);
        budgetMonths.archiveCompleted.mockResolvedValue([]);
        budgetMonths.generateIfMissing.mockResolvedValue(true);
    }

    beforeEach(async () => {
        today = new TZDate(2026, 2, 10, TORONTO);
        await compile();
    });

    afterEach(() => {
        for (const [, job] of scheduler.addCronJob.mock.calls) {
            void job.stop();
        }
    });

    it("generates only the current month while more than the lead days remain", async () => {
        expect.hasAssertions();

        await expect(task.run()).resolves.toStrictEqual({
            archived: 0,
            failedHouseholds: [],
            generated: 1,
            invalidTemplates: []
        });
        expect(budgetMonths.generateIfMissing.mock.calls).toStrictEqual([[FIRST_HOUSEHOLD_ID, "2026-03"]]);
    });

    it("also generates the next month once it starts in at most the lead days", async () => {
        expect.hasAssertions();

        today = new TZDate(2026, 2, 29, TORONTO);
        await compile();

        await task.run();

        expect(budgetMonths.generateIfMissing.mock.calls).toStrictEqual([
            [FIRST_HOUSEHOLD_ID, "2026-03"],
            [FIRST_HOUSEHOLD_ID, "2026-04"]
        ]);
    });

    it("is idempotent: existing budget months are left as they are", async () => {
        expect.hasAssertions();

        budgetMonths.generateIfMissing.mockResolvedValue(false);

        await expect(task.run()).resolves.toStrictEqual(expect.objectContaining({ archived: 0, generated: 0 }));
        await expect(task.run()).resolves.toStrictEqual(expect.objectContaining({ archived: 0, generated: 0 }));
    });

    it("stores the archive of the completed past months, before generating", async () => {
        expect.hasAssertions();

        const order: string[] = [];
        budgetMonths.archiveCompleted.mockImplementation(async () => {
            order.push("archive");
            return Promise.resolve(["2026-01", "2026-02"]);
        });
        budgetMonths.generateIfMissing.mockImplementation(async () => {
            order.push("generate");
            return Promise.resolve(true);
        });

        await expect(task.run()).resolves.toStrictEqual(expect.objectContaining({ archived: 2 }));
        expect(order).toStrictEqual(["archive", "generate"]);
    });

    it("skips a household whose template is invalid and goes on with the others", async () => {
        expect.hasAssertions();

        households.listActiveIds.mockResolvedValue([FIRST_HOUSEHOLD_ID, SECOND_HOUSEHOLD_ID]);
        // The first household's template is invalid; the second one's is fine.
        budgetMonths.generateIfMissing.mockRejectedValueOnce(new TemplateInvalidException([])).mockResolvedValue(true);

        await expect(task.run()).resolves.toStrictEqual({
            archived: 0,
            failedHouseholds: [],
            generated: 1,
            invalidTemplates: [FIRST_HOUSEHOLD_ID]
        });
    });

    it("isolates a household that fails: the others still run", async () => {
        expect.hasAssertions();

        households.listActiveIds.mockResolvedValue([FIRST_HOUSEHOLD_ID, SECOND_HOUSEHOLD_ID, THIRD_HOUSEHOLD_ID]);
        // The second household fails.
        budgetMonths.archiveCompleted
            .mockResolvedValueOnce([])
            .mockRejectedValueOnce(new Error("connection lost"))
            .mockResolvedValueOnce([]);

        await expect(task.run()).resolves.toStrictEqual({
            archived: 0,
            failedHouseholds: [SECOND_HOUSEHOLD_ID],
            generated: 2,
            invalidTemplates: []
        });
        expect(budgetMonths.generateIfMissing.mock.calls.map(([householdId]) => householdId)).toStrictEqual([
            FIRST_HOUSEHOLD_ID,
            THIRD_HOUSEHOLD_ID
        ]);
    });

    it("never throws, even when the households cannot be listed", async () => {
        expect.hasAssertions();

        households.listActiveIds.mockRejectedValue(new Error("database down"));

        await expect(task.run()).resolves.toBeNull();
    });

    it("skips a run while the previous one is still running", async () => {
        expect.hasAssertions();

        let release: () => void = () => undefined;
        budgetMonths.archiveCompleted.mockReturnValue(
            new Promise((resolve) => {
                release = () => {
                    resolve([]);
                };
            })
        );

        const first = task.run();

        await expect(task.run()).resolves.toBeNull();

        release();

        await expect(first).resolves.not.toBeNull();
    });

    it("schedules the daily run at the configured time in TZ", () => {
        expect.hasAssertions();

        task.onApplicationBootstrap();

        expect(scheduler.addCronJob).toHaveBeenCalledWith(BUDGET_MONTH_GENERATION_JOB, expect.anything());

        const job = scheduler.addCronJob.mock.calls.at(0)?.[1];

        expect(job?.cronTime.source).toBe("0 30 4 * * *");
        expect(job?.cronTime.timeZone).toBe(TORONTO);
        expect(job?.isActive).toBe(true);
    });

    it("starts one run at startup without waiting for it", async () => {
        expect.hasAssertions();

        let release: () => void = () => undefined;
        budgetMonths.archiveCompleted.mockReturnValue(
            new Promise((resolve) => {
                release = () => {
                    resolve([]);
                };
            })
        );

        // Returns while the run is still waiting for the database: the API can listen meanwhile.
        task.onApplicationBootstrap();

        expect(budgetMonths.generateIfMissing).not.toHaveBeenCalled();

        release();
        await vi.waitFor(() => {
            expect(budgetMonths.generateIfMissing).toHaveBeenCalledWith(FIRST_HOUSEHOLD_ID, "2026-03");
        });
    });
});
