import type { HealthStatus } from "@buddy/contracts";
import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from "@nestjs/swagger";

import { HealthStatusDto } from "./health-status.dto";
import { HealthUnavailableResponseDto } from "./health-unavailable-response.dto";
import { HealthService } from "./health.service";

@ApiTags("health")
@Controller("health")
export class HealthController {
    constructor(private readonly healthService: HealthService) {}

    @Get()
    @ApiOperation({ operationId: "getHealth" })
    @ApiOkResponse({ type: HealthStatusDto })
    @ApiServiceUnavailableResponse({ description: "The database is unreachable.", type: HealthUnavailableResponseDto })
    public async check(): Promise<HealthStatus> {
        return this.healthService.check();
    }
}
