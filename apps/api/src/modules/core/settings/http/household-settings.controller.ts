import { householdSettingScope } from "@buddy/contracts";
import type { RoundingImpactResponse, SettingsResponse } from "@buddy/contracts";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { CurrentHousehold } from "../../../../common/household-context/current-household.decorator";
import type { HouseholdContext } from "../../../../common/household-context/household-context";
import { HouseholdContextGuard } from "../../../../common/household-context/household-context.guard";
import { ApiErrorResponses } from "../../../../common/http/api-error-responses.decorator";
import { HouseholdParamsDto } from "../../../../common/http/dto/household-params.dto";
import { RoundingImpactService } from "../application/services/rounding-impact.service";
import { SettingsService } from "../application/services/settings.service";
import { RoundingImpactRequestDto } from "./dto/rounding-impact-request.dto";
import { RoundingImpactResponseDto } from "./dto/rounding-impact-response.dto";
import { SettingsResponseDto } from "./dto/settings-response.dto";
import { UpdateSettingsDto } from "./dto/update-settings.dto";

/**
 * The settings layer of a household (`household:<id>`): every key, inherited by its modules unless their own layer
 * sets it, and inheriting the global layer. Writes are refused on an archived household.
 */
@ApiTags("settings")
@UseGuards(HouseholdContextGuard)
@Controller("households/:householdId/settings")
export class HouseholdSettingsController {
    constructor(
        private readonly settingsService: SettingsService,
        private readonly roundingImpactService: RoundingImpactService
    ) {}

    /** The values stored in the household layer (a missing key is inherited), the effective and inherited values. */
    @Get()
    @ApiOperation({ operationId: "getHouseholdSettings" })
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<SettingsResponse> {
        return this.settingsService.get(householdSettingScope(household.id));
    }

    /**
     * Stores the given values in the household layer; `null` removes a key, so the global value applies. A new
     * `amountRounding` rounds, in the same transaction, the household's monthly budget amounts (unless its module
     * layer sets its own).
     */
    @Put()
    @ApiOperation({ operationId: "updateHouseholdSettings" })
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async update(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateSettingsDto
    ): Promise<SettingsResponse> {
        return this.settingsService.update(householdSettingScope(household.id), body);
    }

    /**
     * What storing an `amountRounding` value in the household layer would rewrite in its monthly budget, shown before
     * it is saved. Nothing is written.
     */
    @Post("rounding-impact")
    @ApiOperation({ operationId: "previewHouseholdRoundingImpact" })
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: RoundingImpactResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async roundingImpact(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: RoundingImpactRequestDto
    ): Promise<RoundingImpactResponse> {
        return this.roundingImpactService.preview(householdSettingScope(household.id), body);
    }
}
