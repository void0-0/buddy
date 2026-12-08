import type { RoundingImpactResponse, SettingsResponse } from "@buddy/contracts";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put } from "@nestjs/common";
import { ApiOkResponse, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { ApiErrorResponses } from "../../../../common/http/api-error-responses.decorator";
import { RoundingImpactService } from "../application/services/rounding-impact.service";
import { SettingsService } from "../application/services/settings.service";
import { RoundingImpactRequestDto } from "./dto/rounding-impact-request.dto";
import { RoundingImpactResponseDto } from "./dto/rounding-impact-response.dto";
import { SettingsResponseDto } from "./dto/settings-response.dto";
import { SettingsScopeParamsDto } from "./dto/settings-scope-params.dto";
import { UpdateSettingsDto } from "./dto/update-settings.dto";

@ApiTags("settings")
@Controller("settings/:scope")
export class SettingsController {
    constructor(
        private readonly settingsService: SettingsService,
        private readonly roundingImpactService: RoundingImpactService
    ) {}

    /** The values stored in the layer (a missing key is inherited) and the effective values. */
    @Get()
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses()
    public async get(@Param() params: SettingsScopeParamsDto): Promise<SettingsResponse> {
        return this.settingsService.get(params.scope);
    }

    /** Stores the given values in the layer; `null` removes a key, so it is inherited (the code default for `app`). */
    @Put()
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses(DomainErrorKind.Conflict)
    public async update(
        @Param() params: SettingsScopeParamsDto,
        @Body() body: UpdateSettingsDto
    ): Promise<SettingsResponse> {
        return this.settingsService.update(params.scope, body);
    }

    /**
     * What storing an `amountRounding` value in the layer would do to the monthly budget of every active household,
     * shown before it is saved. Nothing is written.
     */
    @Post("rounding-impact")
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: RoundingImpactResponseDto })
    @ApiErrorResponses()
    public async roundingImpact(
        @Param() params: SettingsScopeParamsDto,
        @Body() body: RoundingImpactRequestDto
    ): Promise<RoundingImpactResponse> {
        return this.roundingImpactService.preview(params.scope, body);
    }
}
