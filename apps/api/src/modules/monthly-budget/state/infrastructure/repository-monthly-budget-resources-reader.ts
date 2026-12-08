import type { IncomeState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import { AccountLookup } from "../../../../common/household-resources/account-lookup";
import type { ParticipantReference } from "../../../../common/household-resources/household-resource-references";
import { ParticipantLookup } from "../../../../common/household-resources/participant-lookup";
import type { RepositoryOptions } from "../../../../common/persistence/repository-options";
import { FixedExpenseRepository } from "../../expenses/application/repositories/fixed-expense.repository";
import { VariableExpenseRepository } from "../../expenses/application/repositories/variable-expense.repository";
import { IncomeRepository } from "../../incomes/application/repositories/income.repository";
import type { Income } from "../../incomes/domain/income.domain";
import { MonthlyBudgetResourcesReader } from "../../shared/application/ports/monthly-budget-resources-reader";
import type { MonthlyBudgetResources } from "../../shared/application/ports/monthly-budget-resources-reader";

/**
 * {@link MonthlyBudgetResourcesReader} adapter: the household's participants and accounts (through the household
 * resources ports) and its incomes and expenses (through their repositories). Soft-deleted resources are left out.
 * Participants come by `sortOrder`, incomes by participant, then name.
 */
@Injectable()
export class RepositoryMonthlyBudgetResourcesReader extends MonthlyBudgetResourcesReader {
    constructor(
        private readonly participantLookup: ParticipantLookup,
        private readonly accountLookup: AccountLookup,
        private readonly incomeRepository: IncomeRepository,
        private readonly fixedExpenseRepository: FixedExpenseRepository,
        private readonly variableExpenseRepository: VariableExpenseRepository
    ) {
        super();
    }

    public async read(householdId: EntityId, options: RepositoryOptions = {}): Promise<MonthlyBudgetResources> {
        // Sequential: the queries may share one transaction (one connection).
        const participants = await this.participantLookup.list(householdId, options);
        const accounts = await this.accountLookup.list(householdId, options);
        const incomes = await this.incomeRepository.findAllByHouseholdId(householdId, options);
        const fixedExpenses = await this.fixedExpenseRepository.findAllByHouseholdId(householdId, options);
        const variableExpenses = await this.variableExpenseRepository.findAllByHouseholdId(householdId, options);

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
