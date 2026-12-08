import type { Household, SetupStatusResponse } from "@buddy/contracts";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from "@nestjs/common";
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { ApiErrorResponses } from "../../../../common/http/api-error-responses.decorator";
import { HouseholdsService } from "../application/services/households.service";
import { CreateHouseholdDto } from "./dto/create-household.dto";
import { HouseholdIdParamsDto } from "./dto/household-id-params.dto";
import { HouseholdDto } from "./dto/household.dto";
import { SetupStatusDto } from "./dto/setup-status.dto";
import { UpdateHouseholdDto } from "./dto/update-household.dto";
import { toHouseholdResponse } from "./mappers/to-household-response";

@ApiTags("households")
@Controller("households")
export class HouseholdsController {
    constructor(private readonly householdsService: HouseholdsService) {}

    /** Every household, archived ones included, by name. */
    @Get()
    @ApiOperation({ operationId: "listHouseholds" })
    @ApiOkResponse({ type: [HouseholdDto] })
    @ApiErrorResponses()
    public async list(): Promise<Household[]> {
        const households = await this.householdsService.list();
        return households.map(toHouseholdResponse);
    }

    /** Whether the setup must run first: it is required while no household exists. */
    @Get("setup-status")
    @ApiOperation({ operationId: "getSetupStatus" })
    @ApiOkResponse({ type: SetupStatusDto })
    @ApiErrorResponses()
    public async setupStatus(): Promise<SetupStatusResponse> {
        return this.householdsService.setupStatus();
    }

    @Post()
    @ApiOperation({ operationId: "createHousehold" })
    @ApiCreatedResponse({ type: HouseholdDto })
    @ApiErrorResponses()
    public async create(@Body() body: CreateHouseholdDto): Promise<Household> {
        return toHouseholdResponse(await this.householdsService.create(body));
    }

    @Get(":id")
    @ApiOperation({ operationId: "getHousehold" })
    @ApiOkResponse({ type: HouseholdDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(@Param() params: HouseholdIdParamsDto): Promise<Household> {
        return toHouseholdResponse(await this.householdsService.get(params.id));
    }

    @Patch(":id")
    @ApiOperation({ operationId: "updateHousehold" })
    @ApiOkResponse({ type: HouseholdDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async update(@Param() params: HouseholdIdParamsDto, @Body() body: UpdateHouseholdDto): Promise<Household> {
        return toHouseholdResponse(await this.householdsService.rename(params.id, body));
    }

    /** Deletes the household with its data. An archived household and the last active household cannot be deleted. */
    @Delete(":id")
    @ApiOperation({ operationId: "deleteHousehold" })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse({ description: "The household is deleted." })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async delete(@Param() params: HouseholdIdParamsDto): Promise<void> {
        await this.householdsService.delete(params.id);
    }

    /** Archives the household: it becomes read-only. The last active household cannot be archived. */
    @Post(":id/archive")
    @ApiOperation({ operationId: "archiveHousehold" })
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: HouseholdDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async archive(@Param() params: HouseholdIdParamsDto): Promise<Household> {
        return toHouseholdResponse(await this.householdsService.archive(params.id));
    }

    /** Makes an archived household active again. */
    @Post(":id/unarchive")
    @ApiOperation({ operationId: "unarchiveHousehold" })
    @HttpCode(HttpStatus.OK)
    @ApiOkResponse({ type: HouseholdDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async unarchive(@Param() params: HouseholdIdParamsDto): Promise<Household> {
        return toHouseholdResponse(await this.householdsService.unarchive(params.id));
    }
}
