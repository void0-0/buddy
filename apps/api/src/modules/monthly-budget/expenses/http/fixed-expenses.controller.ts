import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import type { FixedExpense } from "@buddy/contracts";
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
import { FixedExpensesService } from "../application/services/fixed-expenses.service";
import { CreateFixedExpenseDto } from "./dto/create-fixed-expense.dto";
import { FixedExpenseDto } from "./dto/fixed-expense.dto";
import { UpdateFixedExpenseDto } from "./dto/update-fixed-expense.dto";
import { toFixedExpenseResponse } from "./mappers/to-fixed-expense-response";

@ApiTags("fixed-expenses")
@UseGuards(HouseholdContextGuard)
@Controller(`households/:householdId/${MONTHLY_BUDGET_MODULE_ID}/fixed-expenses`)
export class FixedExpensesController {
    constructor(private readonly fixedExpensesService: FixedExpensesService) {}

    /** The household's fixed expenses, by name. */
    @Get()
    @ApiOperation({ operationId: "listFixedExpenses" })
    @ApiOkResponse({ type: [FixedExpenseDto] })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async list(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<FixedExpense[]> {
        const expenses = await this.fixedExpensesService.list(household.id);
        return expenses.map(toFixedExpenseResponse);
    }

    /**
     * Adds a fixed expense, transferred to an account of the household. The amount must be a multiple of the monthly
     * budget's rounding step (422 `AMOUNT_NOT_ROUNDED`, with the amount rounded up); an unknown account is a 422
     * `UNKNOWN_ACCOUNT`.
     */
    @Post()
    @ApiOperation({ operationId: "createFixedExpense" })
    @ApiCreatedResponse({ type: FixedExpenseDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        DomainErrorKind.Conflict,
        withErrorBody(DomainErrorKind.RuleViolation, AmountNotRoundedResponseDto)
    )
    public async create(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: CreateFixedExpenseDto
    ): Promise<FixedExpense> {
        return toFixedExpenseResponse(await this.fixedExpensesService.create(household.id, body));
    }

    @Get(":id")
    @ApiOperation({ operationId: "getFixedExpense" })
    @ApiOkResponse({ type: FixedExpenseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<FixedExpense> {
        return toFixedExpenseResponse(await this.fixedExpensesService.get(household.id, params.id));
    }

    /** Changes a fixed expense; only the given fields change, with the same rules as a creation. */
    @Patch(":id")
    @ApiOperation({ operationId: "updateFixedExpense" })
    @ApiOkResponse({ type: FixedExpenseDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        DomainErrorKind.Conflict,
        withErrorBody(DomainErrorKind.RuleViolation, AmountNotRoundedResponseDto)
    )
    public async update(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateFixedExpenseDto
    ): Promise<FixedExpense> {
        return toFixedExpenseResponse(await this.fixedExpensesService.update(household.id, params.id, body));
    }

    /** Soft-deletes the fixed expense. */
    @Delete(":id")
    @ApiOperation({ operationId: "deleteFixedExpense" })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse({ description: "The fixed expense is deleted." })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async delete(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<void> {
        await this.fixedExpensesService.delete(household.id, params.id);
    }
}
