import type { Income, Participant } from "@buddy/contracts";
import { describe, expect, it } from "vitest";

import { groupIncomesByParticipant, monthlyIncomeCents } from "./incomes";

const ALEX: Participant = { householdId: "h", id: "p-alex", name: "Alex", sortOrder: 1 };
const SAM: Participant = { householdId: "h", id: "p-sam", name: "Sam", sortOrder: 0 };

function income(id: string, participantId: string, amountCents: number, schedule: Income["schedule"]): Income {
    return { amountCents, householdId: "h", id, name: id, participantId, schedule };
}

describe("the incomes", () => {
    it("count two paychecks a month for a biweekly income", () => {
        expect.hasAssertions();
        expect(
            monthlyIncomeCents({ amountCents: 155_000, schedule: { anchorDate: "2026-01-09", kind: "biweekly" } })
        ).toBe(310_000);
        expect(monthlyIncomeCents({ amountCents: 200_000, schedule: { kind: "first" } })).toBe(200_000);
    });

    it("are grouped by participant, in participant order, with each monthly total", () => {
        expect.hasAssertions();

        const groups = groupIncomesByParticipant(
            [ALEX, SAM],
            [
                income("salary", ALEX.id, 200_000, { kind: "first" }),
                income("bonus", ALEX.id, 10_000, { kind: "last" }),
                income("pay", SAM.id, 155_000, { anchorDate: "2026-01-09", kind: "biweekly" })
            ]
        );

        expect(groups.map((group) => group.participant.name)).toStrictEqual(["Sam", "Alex"]);
        expect(groups.map((group) => group.monthlyCents)).toStrictEqual([310_000, 210_000]);
        expect(groups[1]?.incomes.map((item) => item.id)).toStrictEqual(["bonus", "salary"]);
    });
});
