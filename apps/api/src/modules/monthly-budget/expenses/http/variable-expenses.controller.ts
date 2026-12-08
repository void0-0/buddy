import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import type { VariableExpense } from "@buddy/contracts";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { CurrentHousehold } from "../../../../common/household-context/current-household.decorator";
import type { HouseholdContext } from "../../../../common/household-context/household-context";
import { HouseholdContextGuard } from "../../../../common/household-context/household-context.guard";
import { ApiErrorResponses, withErrorBody } from "../../../../common/http/api-error-responses.decorator";
import { HouseholdParamsDto } from "../../../../common/http/dto/household-params.dto";
import { HouseholdResourceParamsDto } from "../../../../common/http/dto/household-resource-params.dto";
import { AmountNotRoundedResponseDto } from "../../shared/http/dto/amount-not-rounded-response.dto";
import { VariableExpensesService } from "../application/services/variable-expenses.service";
import { CreateVariableExpenseDto } from "./dto/create-variable-expense.dto";
import { UpdateVariableExpenseDto } from "./dto/update-variable-expense.dto";
import { VariableExpenseDto } from "./dto/variable-expense.dto";
import { toVariableExpenseResponse } from "./mappers/to-variable-expense-response";

@ApiTags("variable-expenses")
@UseGuards(HouseholdContextGuard)
@Controller(`households/:householdId/${MONTHLY_BUDGET_MODULE_ID}/variable-expenses`)
export class VariableExpensesController {
    constructor(private readonly variableExpensesService: VariableExpensesService) {}

    /** The household's variable expenses, by name. */
    @Get()
    @ApiOperation({ operationId: "listVariableExpenses" })
    @ApiOkResponse({ type: [VariableExpenseDto] })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async list(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<VariableExpense[]> {
        const expenses = await this.variableExpensesService.list(household.id);
        return expenses.map(toVariableExpenseResponse);
    }

    /**
     * Adds a variable expense, transferred to an account of the household. The amount must be a multiple of the monthly
     * budget's rounding step (422 `AMOUNT_NOT_ROUNDED`, with the amount rounded up); an unknown account is a 422
     * `UNKNOWN_ACCOUNT`.
     */
    @Post()
    @ApiOperation({ operationId: "createVariableExpense" })
    @ApiCreatedResponse({ type: VariableExpenseDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        DomainErrorKind.Conflict,
        withErrorBody(DomainErrorKind.RuleViolation, AmountNotRoundedResponseDto)
    )
    public async create(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: CreateVariableExpenseDto
    ): Promise<VariableExpense> {
        return toVariableExpenseResponse(await this.variableExpensesService.create(household.id, body));
    }

    @Get(":id")
    @ApiOperation({ operationId: "getVariableExpense" })
    @ApiOkResponse({ type: VariableExpenseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<VariableExpense> {
        return toVariableExpenseResponse(await this.variableExpensesService.get(household.id, params.id));
    }

    /** Changes a variable expense; only the given fields change, with the same rules as a creation. */
    @Patch(":id")
    @ApiOperation({ operationId: "updateVariableExpense" })
    @ApiOkResponse({ type: VariableExpenseDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        DomainErrorKind.Conflict,
        withErrorBody(DomainErrorKind.RuleViolation, AmountNotRoundedResponseDto)
    )
    public async update(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateVariableExpenseDto
    ): Promise<VariableExpense> {
        return toVariableExpenseResponse(await this.variableExpensesService.update(household.id, params.id, body));
    }

    /** Soft-deletes the variable expense. */
    @Delete(":id")
    @ApiOperation({ operationId: "deleteVariableExpense" })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse({ description: "The variable expense is deleted." })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async delete(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<void> {
        await this.variableExpensesService.delete(household.id, params.id);
    }
}
