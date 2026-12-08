import type { Participant } from "@buddy/contracts";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { CurrentHousehold } from "../../../../common/household-context/current-household.decorator";
import type { HouseholdContext } from "../../../../common/household-context/household-context";
import { HouseholdContextGuard } from "../../../../common/household-context/household-context.guard";
import { ApiErrorResponses } from "../../../../common/http/api-error-responses.decorator";
import { HouseholdParamsDto } from "../../../../common/http/dto/household-params.dto";
import { HouseholdResourceParamsDto } from "../../../../common/http/dto/household-resource-params.dto";
import { ParticipantsService } from "../application/services/participants.service";
import { CreateParticipantDto } from "./dto/create-participant.dto";
import { ParticipantDto } from "./dto/participant.dto";
import { UpdateParticipantDto } from "./dto/update-participant.dto";
import { toParticipantResponse } from "./mappers/to-participant-response";

@ApiTags("participants")
@UseGuards(HouseholdContextGuard)
@Controller("households/:householdId/participants")
export class ParticipantsController {
    constructor(private readonly participantsService: ParticipantsService) {}

    /** The household's participants, by `sortOrder`. */
    @Get()
    @ApiOperation({ operationId: "listParticipants" })
    @ApiOkResponse({ type: [ParticipantDto] })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async list(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<Participant[]> {
        const participants = await this.participantsService.list(household.id);
        return participants.map(toParticipantResponse);
    }

    /** Adds a participant; without `sortOrder`, it goes last. */
    @Post()
    @ApiOperation({ operationId: "createParticipant" })
    @ApiCreatedResponse({ type: ParticipantDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async create(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: CreateParticipantDto
    ): Promise<Participant> {
        return toParticipantResponse(await this.participantsService.create(household.id, body));
    }

    @Get(":id")
    @ApiOperation({ operationId: "getParticipant" })
    @ApiOkResponse({ type: ParticipantDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<Participant> {
        return toParticipantResponse(await this.participantsService.get(household.id, params.id));
    }

    /** Renames or reorders a participant; only the given fields change. */
    @Patch(":id")
    @ApiOperation({ operationId: "updateParticipant" })
    @ApiOkResponse({ type: ParticipantDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async update(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateParticipantDto
    ): Promise<Participant> {
        return toParticipantResponse(await this.participantsService.update(household.id, params.id, body));
    }

    /** Soft-deletes the participant. */
    @Delete(":id")
    @ApiOperation({ operationId: "deleteParticipant" })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse({ description: "The participant is deleted." })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async delete(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<void> {
        await this.participantsService.delete(household.id, params.id);
    }
}
