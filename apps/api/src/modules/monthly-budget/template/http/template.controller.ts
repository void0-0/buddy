import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import type { AutoBalanceProposal, TemplateResponse } from "@buddy/contracts";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { CurrentHousehold } from "../../../../common/household-context/current-household.decorator";
import type { HouseholdContext } from "../../../../common/household-context/household-context";
import { HouseholdContextGuard } from "../../../../common/household-context/household-context.guard";
import { ApiErrorResponses, withErrorBody } from "../../../../common/http/api-error-responses.decorator";
import { HouseholdParamsDto } from "../../../../common/http/dto/household-params.dto";
import { TemplateService } from "../application/services/template.service";
import { AutoBalanceProposalDto } from "./dto/auto-balance-proposal.dto";
import { AutoBalanceDto } from "./dto/auto-balance.dto";
import { TemplateResponseDto } from "./dto/template-response.dto";
import { TemplateUpdateInvalidResponseDto } from "./dto/template-update-invalid-response.dto";
import { TemplateVersionConflictResponseDto } from "./dto/template-version-conflict-response.dto";
import { UpdateTemplateDto } from "./dto/update-template.dto";
import { toTemplateResponse } from "./mappers/to-template-response";

@ApiTags("template")
@UseGuards(HouseholdContextGuard)
@Controller(`households/:householdId/${MONTHLY_BUDGET_MODULE_ID}/template`)
export class TemplateController {
    constructor(private readonly templateService: TemplateService) {}

    /**
     * The household's template: lines in template order (one per expense), each with a share per participant and a
     * contribution per planned paycheck, the `version` to send back with a change, and the `validation` under the
     * effective rounding (valid when empty). Created on first read.
     */
    @Get()
    @ApiOperation({ operationId: "getTemplate" })
    @ApiOkResponse({ type: TemplateResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<TemplateResponse> {
        return toTemplateResponse(await this.templateService.get(household));
    }

    /**
     * Saves the amounts of the listed lines (their shares and contributions are replaced; other lines are unchanged).
     * A stale `version` is a 409 `TEMPLATE_VERSION_CONFLICT` with the current one; a line, participant, income or
     * paycheck the template does not plan is a 422 `TEMPLATE_UPDATE_INVALID`. An unbalanced template is saved.
     */
    @Put()
    @ApiOperation({ operationId: "updateTemplate" })
    @ApiOkResponse({ type: TemplateResponseDto })
    @ApiErrorResponses(
        DomainErrorKind.NotFound,
        withErrorBody(DomainErrorKind.Conflict, TemplateVersionConflictResponseDto),
        withErrorBody(DomainErrorKind.RuleViolation, TemplateUpdateInvalidResponseDto)
    )
    public async update(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateTemplateDto
    ): Promise<TemplateResponse> {
        return toTemplateResponse(await this.templateService.update(household.id, body));
    }

    /**
     * Drafts the amounts of one line or of the whole template, without saving them: apply the proposal with a `PUT`.
     * Lines that cannot be balanced are left out of the proposal and listed in `issues`.
     */
    @Post("auto-balance")
    @ApiOperation({ operationId: "proposeAutoBalance" })
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: AutoBalanceProposalDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async autoBalance(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: AutoBalanceDto
    ): Promise<AutoBalanceProposal> {
        return this.templateService.autoBalance(household.id, body);
    }
}
