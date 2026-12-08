import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import type { Income } from "@buddy/contracts";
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
import { IncomesService } from "../application/services/incomes.service";
import { CreateIncomeDto } from "./dto/create-income.dto";
import { IncomeDto } from "./dto/income.dto";
import { UpdateIncomeDto } from "./dto/update-income.dto";
import { toIncomeResponse } from "./mappers/to-income-response";

@ApiTags("incomes")
@UseGuards(HouseholdContextGuard)
@Controller(`households/:householdId/${MONTHLY_BUDGET_MODULE_ID}/incomes`)
export class IncomesController {
    constructor(private readonly incomesService: IncomesService) {}

    /** The household's incomes, by name. */
    @Get()
    @ApiOperation({ operationId: "listIncomes" })
    @ApiOkResponse({ type: [IncomeDto] })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async list(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<Income[]> {
        const incomes = await this.incomesService.list(household.id);
        return incomes.map(toIncomeResponse);
    }

    /**
     * Adds an income to a participant of the household. The amount must be a multiple of the monthly budget's rounding
     * step (422 `AMOUNT_NOT_ROUNDED`, with the amount rounded down); an unknown participant is a 422
     * `UNKNOWN_PARTICIPANT`.
     */
    @Post()
    @ApiOperation({ operationId: "createIncome" })
    @ApiCreatedResponse({ type: IncomeDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        DomainErrorKind.Conflict,
        withErrorBody(DomainErrorKind.RuleViolation, AmountNotRoundedResponseDto)
    )
    public async create(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: CreateIncomeDto
    ): Promise<Income> {
        return toIncomeResponse(await this.incomesService.create(household.id, body));
    }

    @Get(":id")
    @ApiOperation({ operationId: "getIncome" })
    @ApiOkResponse({ type: IncomeDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<Income> {
        return toIncomeResponse(await this.incomesService.get(household.id, params.id));
    }

    /** Changes an income; only the given fields change, with the same rules as a creation. */
    @Patch(":id")
    @ApiOperation({ operationId: "updateIncome" })
    @ApiOkResponse({ type: IncomeDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        DomainErrorKind.Conflict,
        withErrorBody(DomainErrorKind.RuleViolation, AmountNotRoundedResponseDto)
    )
    public async update(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateIncomeDto
    ): Promise<Income> {
        return toIncomeResponse(await this.incomesService.update(household.id, params.id, body));
    }

    /** Soft-deletes the income. */
    @Delete(":id")
    @ApiOperation({ operationId: "deleteIncome" })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse({ description: "The income is deleted." })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async delete(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<void> {
        await this.incomesService.delete(household.id, params.id);
    }
}
