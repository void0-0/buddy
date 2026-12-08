import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { MonthlyBudgetResourcesReader } from "../../../shared/application/ports/monthly-budget-resources-reader";
import {
    ALEX_ID,
    GROCERIES_ID,
    groceriesLineFixture,
    HOUSEHOLD_ID,
    RENT_ID,
    RENT_LINE_ID,
    rentLineFixture,
    resourcesFixture,
    SAM_ID
} from "../../../shared/testing/monthly-budget-state.mock";
import { TEMPLATE_ID, templateFixture } from "../../../template/testing/template.mock";
import { TemplateRepository } from "../repositories/template.repository";
import { TemplateWriter } from "./template-writer.service";

/** The first id the writer generates in each test. */
const FIRST_NEW_ID = "019b0e2a-0000-7000-8000-000000000000";

describe("TemplateWriter", () => {
    let writer: TemplateWriter;
    let repository: Mocked<TemplateRepository>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let transaction: MockDatabaseTransactions;

    beforeEach(async () => {
        let next = 0;
        const { unit, unitRef } = await TestBed.solitary(TemplateWriter)
            .mock(IdGenerator)
            .final({ generate: () => `019b0e2a-0000-7000-8000-${String(next++).padStart(12, "0")}` })
            .compile();
        writer = unit;
        repository = unitRef.get(TemplateRepository);
        publisher = unitRef.get(RealtimeEventPublisher);
        unitRef.get(MonthlyBudgetResourcesReader).read.mockResolvedValue(resourcesFixture());
        transaction = new MockDatabaseTransactions();
    });

    it("locks the template FOR UPDATE and reads the resources in the transaction", async () => {
        expect.hasAssertions();

        repository.findByHouseholdId.mockResolvedValue(templateFixture());

        await writer.lockForWrite(HOUSEHOLD_ID, transaction);

        expect(repository.findByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, { lock: RowLock.Update, transaction });
    });

    it("creates a missing template at version 0 with a line per expense at 0", async () => {
        expect.hasAssertions();

        repository.findByHouseholdId.mockResolvedValue(null);

        const { storedVersion, template } = await writer.lockForWrite(HOUSEHOLD_ID, transaction);

        expect({ storedVersion, version: template.version }).toStrictEqual({ storedVersion: 0, version: 0 });
        expect(template.lines.map((line) => [line.expenseKind, line.expenseId])).toStrictEqual([
            ["fixed", RENT_ID],
            ["variable", GROCERIES_ID]
        ]);
        expect(template.lines.flatMap((line) => line.shares.map((share) => share.amountCents))).toStrictEqual([
            0, 0, 0, 0
        ]);
        expect(repository.create).toHaveBeenCalledWith(
            { householdId: HOUSEHOLD_ID, id: template.id, version: 0 },
            { transaction }
        );
        expect(repository.createLines.mock.calls[0]?.[2][0]?.shares).toStrictEqual([
            { amountCents: 0, id: expect.any(String) as string, participantId: ALEX_ID },
            { amountCents: 0, id: expect.any(String) as string, participantId: SAM_ID }
        ]);
    });

    it("pushes a created template as created, at version 0", async () => {
        expect.hasAssertions();

        repository.findByHouseholdId.mockResolvedValue(null);

        const { template } = await writer.lockForWrite(HOUSEHOLD_ID, transaction);

        expect(publisher.publish).toHaveBeenCalledWith(
            { action: "created", entity: "template", householdId: HOUSEHOLD_ID, id: template.id, version: 0 },
            transaction
        );
        expect(repository.updateVersion).not.toHaveBeenCalled();
    });

    it("answers a complete template in step with the resources, without writing", async () => {
        expect.hasAssertions();

        repository.findByHouseholdId.mockResolvedValue(
            templateFixture({
                lines: [
                    rentLineFixture({ shares: [{ amountCents: 120_000, participantId: ALEX_ID }] }),
                    groceriesLineFixture()
                ]
            })
        );

        const { storedVersion, template } = await writer.lockForWrite(HOUSEHOLD_ID, transaction);

        expect({ storedVersion, version: template.version }).toStrictEqual({ storedVersion: 3, version: 3 });
        expect(template.lines[0]?.shares).toStrictEqual([
            { amountCents: 120_000, participantId: ALEX_ID },
            { amountCents: 0, participantId: SAM_ID }
        ]);
        expect(repository.createLines).not.toHaveBeenCalled();
        expect(publisher.publish).not.toHaveBeenCalled();
    });

    it("adds the line of an expense without one, as a new version", async () => {
        expect.hasAssertions();

        repository.findByHouseholdId.mockResolvedValue(templateFixture({ lines: [rentLineFixture()] }));

        const { storedVersion, template } = await writer.lockForWrite(HOUSEHOLD_ID, transaction);

        expect({ storedVersion, version: template.version }).toStrictEqual({ storedVersion: 3, version: 4 });
        expect(template.lines.map((line) => line.id)).toStrictEqual([RENT_LINE_ID, FIRST_NEW_ID]);
        expect(repository.createLines).toHaveBeenCalledWith(
            HOUSEHOLD_ID,
            TEMPLATE_ID,
            [expect.objectContaining({ expenseId: GROCERIES_ID, expenseKind: "variable", id: FIRST_NEW_ID })],
            { transaction }
        );
        expect(repository.updateVersion).toHaveBeenCalledWith(HOUSEHOLD_ID, TEMPLATE_ID, 4, { transaction });
        expect(publisher.publish).toHaveBeenCalledWith(
            { action: "updated", entity: "template", householdId: HOUSEHOLD_ID, id: TEMPLATE_ID, version: 4 },
            transaction
        );
    });

    it("saves a new version and pushes it with the version", async () => {
        expect.hasAssertions();

        const template = templateFixture();

        await writer.saveVersion(template, transaction);

        expect(template.version).toBe(4);
        expect(repository.updateVersion).toHaveBeenCalledWith(HOUSEHOLD_ID, TEMPLATE_ID, 4, { transaction });
        expect(publisher.publish).toHaveBeenCalledWith(
            { action: "updated", entity: "template", householdId: HOUSEHOLD_ID, id: TEMPLATE_ID, version: 4 },
            transaction
        );
    });

    it("increments the version once per transaction, whatever the number of changes", async () => {
        expect.hasAssertions();

        const template = templateFixture();
        const reread = templateFixture({ version: 4 });

        await writer.saveVersion(template, transaction);
        await writer.saveVersion(reread, transaction);
        await writer.saveVersion(template, new MockDatabaseTransactions());

        expect(repository.updateVersion.mock.calls.map(([, , version]) => version)).toStrictEqual([4, 5]);
        expect(reread.version).toBe(4);
        expect(publisher.publish).toHaveBeenCalledTimes(2);
    });

    it("counts a creation as the transaction's change", async () => {
        expect.hasAssertions();

        repository.findByHouseholdId.mockResolvedValue(null);
        const { template } = await writer.lockForWrite(HOUSEHOLD_ID, transaction);

        await writer.saveVersion(template, transaction);

        expect(template.version).toBe(0);
        expect(repository.updateVersion).not.toHaveBeenCalled();
    });

    it("gives every share and contribution row a new id", () => {
        expect.hasAssertions();

        const amounts = writer.toAmounts(rentLineFixture());

        expect(new Set([...amounts.shares, ...amounts.contributions].map((row) => row.id)).size).toBe(5);
        expect(amounts.shares).toStrictEqual(
            rentLineFixture().shares.map((share) => ({ ...share, id: expect.any(String) as string }))
        );
    });
});
