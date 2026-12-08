import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import type { BudgetMonthDetail, BudgetMonthListResponse } from "@buddy/contracts";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { CurrentHousehold } from "../../../../common/household-context/current-household.decorator";
import type { HouseholdContext } from "../../../../common/household-context/household-context";
import { HouseholdContextGuard } from "../../../../common/household-context/household-context.guard";
import { ApiErrorResponses, withErrorBody } from "../../../../common/http/api-error-responses.decorator";
import { HouseholdParamsDto } from "../../../../common/http/dto/household-params.dto";
import { BudgetMonthsService } from "../application/services/budget-months.service";
import { BudgetMonthDetailDto } from "./dto/budget-month-detail.dto";
import { BudgetMonthLineParamsDto } from "./dto/budget-month-line-params.dto";
import { BudgetMonthListResponseDto } from "./dto/budget-month-list-response.dto";
import { BudgetMonthParamsDto } from "./dto/budget-month-params.dto";
import { TemplateInvalidResponseDto } from "./dto/template-invalid-response.dto";
import { UpdateBudgetMonthLineDto } from "./dto/update-budget-month-line.dto";
import { toBudgetMonthDetailResponse, toBudgetMonthListResponse } from "./mappers/to-budget-month-response";

@ApiTags("budget-months")
@UseGuards(HouseholdContextGuard)
@Controller(`households/:householdId/${MONTHLY_BUDGET_MODULE_ID}/months`)
export class BudgetMonthsController {
    constructor(private readonly budgetMonthsService: BudgetMonthsService) {}

    /**
     * The household's budget months, oldest first, each with its line counts and state (`open`, `late`, `archived`),
     * and the month the Months page shows by default (`null` without one).
     */
    @Get()
    @ApiOperation({ operationId: "listBudgetMonths" })
    @ApiOkResponse({ type: BudgetMonthListResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async list(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<BudgetMonthListResponse> {
        return toBudgetMonthListResponse(await this.budgetMonthsService.list(household.id));
    }

    /** The budget month of a month: its paychecks by date, each with its transfers, and its state. */
    @Get(":month")
    @ApiOperation({ operationId: "getBudgetMonth" })
    @ApiOkResponse({ type: BudgetMonthDetailDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() params: BudgetMonthParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<BudgetMonthDetail> {
        return toBudgetMonthDetailResponse(await this.budgetMonthsService.get(household.id, params.month));
    }

    /**
     * Generates the budget month of a month from the template, or generates it again while no line is paid (409
     * `BUDGET_MONTH_HAS_PAID_LINES`) and it is not archived (409 `BUDGET_MONTH_ARCHIVED`). An invalid template is a
     * 409 `TEMPLATE_INVALID` with its validation errors. Only a past month, the current month or the next month can be
     * generated (422 `BUDGET_MONTH_TOO_FAR`).
     */
    @Post(":month/generate")
    @ApiOperation({ operationId: "generateBudgetMonth" })
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: BudgetMonthDetailDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        withErrorBody(DomainErrorKind.Conflict, TemplateInvalidResponseDto),
        DomainErrorKind.RuleViolation
    )
    public async generate(
        @Param() params: BudgetMonthParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<BudgetMonthDetail> {
        return toBudgetMonthDetailResponse(await this.budgetMonthsService.generate(household.id, params.month));
    }

    /**
     * Ticks or unticks a line; a line already in the requested state is answered as is. An archived budget month is
     * otherwise read-only (409 `BUDGET_MONTH_ARCHIVED`); ticking the last
     * unpaid line of a late month archives it and needs `confirmArchive: true` (409
     * `BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED` otherwise).
     */
    @Patch(":month/lines/:id")
    @ApiOperation({ operationId: "updateBudgetMonthLine" })
    @ApiOkResponse({ type: BudgetMonthDetailDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async updateLine(
        @Param() params: BudgetMonthLineParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateBudgetMonthLineDto
    ): Promise<BudgetMonthDetail> {
        return toBudgetMonthDetailResponse(
            await this.budgetMonthsService.updateLine(household.id, params.month, params.id, body)
        );
    }
}
