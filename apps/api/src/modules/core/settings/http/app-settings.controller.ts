import { APP_SETTING_SCOPE } from "@buddy/contracts";
import type { RoundingImpactResponse, SettingsResponse } from "@buddy/contracts";
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { ApiErrorResponses } from "../../../../common/http/api-error-responses.decorator";
import { RoundingImpactService } from "../application/services/rounding-impact.service";
import { SettingsService } from "../application/services/settings.service";
import { RoundingImpactRequestDto } from "./dto/rounding-impact-request.dto";
import { RoundingImpactResponseDto } from "./dto/rounding-impact-response.dto";
import { SettingsResponseDto } from "./dto/settings-response.dto";
import { UpdateSettingsDto } from "./dto/update-settings.dto";

/** The global settings layer (`app`): what every household inherits unless its own layers set a key. */
@ApiTags("settings")
@Controller("settings/app")
export class AppSettingsController {
    constructor(
        private readonly settingsService: SettingsService,
        private readonly roundingImpactService: RoundingImpactService
    ) {}

    /** The values stored in the global layer (a missing key is the code default) and the effective values. */
    @Get()
    @ApiOperation({ operationId: "getAppSettings" })
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses()
    public async get(): Promise<SettingsResponse> {
        return this.settingsService.get(APP_SETTING_SCOPE);
    }

    /**
     * Stores the given values in the global layer; `null` removes a key, so the code default applies. A new
     * `amountRounding` rounds, in the same transaction, the monthly budget amounts of every active household whose
     * household and module layers inherit it.
     */
    @Put()
    @ApiOperation({ operationId: "updateAppSettings" })
    @ApiOkResponse({ type: SettingsResponseDto })
    @ApiErrorResponses(DomainErrorKind.Conflict)
    public async update(@Body() body: UpdateSettingsDto): Promise<SettingsResponse> {
        return this.settingsService.update(APP_SETTING_SCOPE, body);
    }

    /**
     * What storing an `amountRounding` value in the global layer would rewrite in the monthly budget of the active
     * households that inherit it, shown before it is saved. Nothing is written.
     */
    @Post("rounding-impact")
    @ApiOperation({ operationId: "previewAppRoundingImpact" })
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: RoundingImpactResponseDto })
    @ApiErrorResponses()
    public async roundingImpact(@Body() body: RoundingImpactRequestDto): Promise<RoundingImpactResponse> {
        return this.roundingImpactService.preview(APP_SETTING_SCOPE, body);
    }
}
