import { householdModuleSettingScope } from "@buddy/contracts";
import type { RoundingImpactResponse, SettingsResponse } from "@buddy/contracts";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { CurrentHousehold } from "../../../../common/household-context/current-household.decorator";
import type { HouseholdContext } from "../../../../common/household-context/household-context";
import { HouseholdContextGuard } from "../../../../common/household-context/household-context.guard";
import { ApiErrorResponses } from "../../../../common/http/api-error-responses.decorator";
import { RoundingImpactService } from "../application/services/rounding-impact.service";
import { SettingsService } from "../application/services/settings.service";
import { HouseholdModuleSettingsParamsDto } from "./dto/household-module-settings-params.dto";
import { RoundingImpactRequestDto } from "./dto/rounding-impact-request.dto";
import { RoundingImpactResponseDto } from "./dto/rounding-impact-response.dto";
import { SettingsResponseDto } from "./dto/settings-response.dto";
import { UpdateSettingsDto } from "./dto/update-settings.dto";

/**
 * The settings layer of one module in a household (`household:<id>:module:<module>`), inheriting the household layer.
 * Writes are refused on an archived household.
 */
@ApiTags("settings")
@UseGuards(HouseholdContextGuard)
@Controller("households/:householdId/modules/:moduleId/settings")
export class HouseholdModuleSettingsController {
    constructor(
        private readonly settingsService: SettingsService,
        private readonly roundingImpactService: RoundingImpactService
    ) {}

    /** The values stored in the module layer (a missing key is inherited), the effective and inherited values. */
    @Get()
    @ApiOperation({ operationId: "getHouseholdModuleSettings" })
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() params: HouseholdModuleSettingsParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<SettingsResponse> {
        return this.settingsService.get(householdModuleSettingScope(household.id, params.moduleId));
    }

    /**
     * Stores the given values in the module layer; `null` removes a key, so the household value applies. A new
     * `amountRounding` of the monthly budget rounds its amounts in the same transaction.
     */
    @Put()
    @ApiOperation({ operationId: "updateHouseholdModuleSettings" })
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async update(
        @Param() params: HouseholdModuleSettingsParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateSettingsDto
    ): Promise<SettingsResponse> {
        return this.settingsService.update(householdModuleSettingScope(household.id, params.moduleId), body);
    }

    /**
     * What storing an `amountRounding` value in the module layer would rewrite in the household's monthly budget,
     * shown before it is saved. Nothing is written.
     */
    @Post("rounding-impact")
    @ApiOperation({ operationId: "previewHouseholdModuleRoundingImpact" })
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: RoundingImpactResponseDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async roundingImpact(
        @Param() params: HouseholdModuleSettingsParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: RoundingImpactRequestDto
    ): Promise<RoundingImpactResponse> {
        return this.roundingImpactService.preview(householdModuleSettingScope(household.id, params.moduleId), body);
    }
}
