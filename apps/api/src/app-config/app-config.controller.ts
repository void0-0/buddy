import type { AppConfigResponse } from "@buddy/contracts";
import { Controller, Get, Inject } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import type { Env } from "../common/config/env.schema";
import { ENV } from "../common/config/env.token";
import { AppConfigResponseDto } from "./app-config-response.dto";

/** Exposes the instance settings the web app needs to display data (currency, time zone). No secret goes here. */
@ApiTags("app-config")
@Controller("app-config")
export class AppConfigController {
    constructor(@Inject(ENV) private readonly env: Pick<Env, "CURRENCY" | "TZ">) {}

    @Get()
    @ApiOperation({ operationId: "getAppConfig" })
    @ApiOkResponse({ type: AppConfigResponseDto })
    public get(): AppConfigResponse {
        return { currency: this.env.CURRENCY, timeZone: this.env.TZ };
    }
}
