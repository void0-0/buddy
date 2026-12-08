import type { IncomeState, MonthlyBudgetState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import { AccountLookup } from "../../../../common/household-resources/account-lookup";
import type { ParticipantReference } from "../../../../common/household-resources/household-resource-references";
import { ParticipantLookup } from "../../../../common/household-resources/participant-lookup";
import { MonthlyBudgetStateReader } from "../../../../common/settings/monthly-budget-state-reader";
import { FixedExpenseRepository } from "../../expenses/application/repositories/fixed-expense.repository";
import { VariableExpenseRepository } from "../../expenses/application/repositories/variable-expense.repository";
import { IncomeRepository } from "../../incomes/application/repositories/income.repository";
import type { Income } from "../../incomes/domain/income.domain";
import { TemplateStateReader } from "../application/ports/template-state-reader";

/**
 * {@link MonthlyBudgetStateReader} adapter: the household's participants and accounts (through the household
 * resources ports), its incomes and expenses (through their repositories) and its template (through
 * {@link TemplateStateReader}). Soft-deleted resources are left out. Participants come by `sortOrder`, incomes by
 * participant, then name.
 */
@Injectable()
export class RepositoryMonthlyBudgetStateReader extends MonthlyBudgetStateReader {
    constructor(
        private readonly participantLookup: ParticipantLookup,
        private readonly accountLookup: AccountLookup,
        private readonly incomeRepository: IncomeRepository,
        private readonly fixedExpenseRepository: FixedExpenseRepository,
        private readonly variableExpenseRepository: VariableExpenseRepository,
        private readonly templateStateReader: TemplateStateReader
    ) {
        super();
    }

    public async read(householdId: EntityId): Promise<MonthlyBudgetState> {
        const [participants, accounts, incomes, fixedExpenses, variableExpenses, template] = await Promise.all([
            this.participantLookup.list(householdId),
            this.accountLookup.list(householdId),
            this.incomeRepository.findAllByHouseholdId(householdId),
            this.fixedExpenseRepository.findAllByHouseholdId(householdId),
            this.variableExpenseRepository.findAllByHouseholdId(householdId),
            this.templateStateReader.read(householdId)
        ]);

        return {
            accounts: accounts.map(({ id, name }) => ({ id, name })),
            fixedExpenses: fixedExpenses.map(({ accountId, amountCents, dueDay, id, name }) => ({
                accountId,
                amountCents,
                dueDay,
                id,
                name
            })),
            incomes: byParticipant(incomes, participants).map(toIncomeState),
            participants: participants.map(({ id, name, sortOrder }) => ({ id, name, sortOrder })),
            template,
            variableExpenses: variableExpenses.map(({ accountId, amountCents, dueDay, id, name }) => ({
                accountId,
                amountCents,
                dueDay,
                id,
                name
            }))
        };
    }
}

/** The incomes in participant order, keeping their order (by name) within a participant. */
function byParticipant(incomes: readonly Income[], participants: readonly ParticipantReference[]): Income[] {
    const position = new Map(participants.map((participant, index) => [participant.id, index]));
    return incomes.toSorted(
        (left, right) =>
            (position.get(left.participantId) ?? participants.length) -
            (position.get(right.participantId) ?? participants.length)
    );
}

function toIncomeState({ amountCents, id, name, participantId, schedule }: Income): IncomeState {
    return { amountCents, id, name, participantId, schedule };
}
