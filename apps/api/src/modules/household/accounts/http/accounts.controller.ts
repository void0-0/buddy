import type { Account } from "@buddy/contracts";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { DomainErrorKind } from "../../../../common/domain/exceptions/domain.exception";
import { CurrentHousehold } from "../../../../common/household-context/current-household.decorator";
import type { HouseholdContext } from "../../../../common/household-context/household-context";
import { HouseholdContextGuard } from "../../../../common/household-context/household-context.guard";
import { ApiErrorResponses, withErrorBody } from "../../../../common/http/api-error-responses.decorator";
import { HouseholdParamsDto } from "../../../../common/http/dto/household-params.dto";
import { HouseholdResourceParamsDto } from "../../../../common/http/dto/household-resource-params.dto";
import { AccountsService } from "../application/services/accounts.service";
import { AccountInUseResponseDto } from "./dto/account-in-use-response.dto";
import { AccountDto } from "./dto/account.dto";
import { CreateAccountDto } from "./dto/create-account.dto";
import { UpdateAccountDto } from "./dto/update-account.dto";
import { toAccountResponse } from "./mappers/to-account-response";

@ApiTags("accounts")
@UseGuards(HouseholdContextGuard)
@Controller("households/:householdId/accounts")
export class AccountsController {
    constructor(private readonly accountsService: AccountsService) {}

    /** The household's accounts, by name. */
    @Get()
    @ApiOperation({ operationId: "listAccounts" })
    @ApiOkResponse({ type: [AccountDto] })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async list(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<Account[]> {
        const accounts = await this.accountsService.list(household.id);
        return accounts.map(toAccountResponse);
    }

    /** Adds an account; its name must be free in the household. */
    @Post()
    @ApiOperation({ operationId: "createAccount" })
    @ApiCreatedResponse({ type: AccountDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async create(
        @Param() _params: HouseholdParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: CreateAccountDto
    ): Promise<Account> {
        return toAccountResponse(await this.accountsService.create(household.id, body));
    }

    @Get(":id")
    @ApiOperation({ operationId: "getAccount" })
    @ApiOkResponse({ type: AccountDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async get(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<Account> {
        return toAccountResponse(await this.accountsService.get(household.id, params.id));
    }

    /** Changes the name or the note of an account; only the given fields change (`note: null` clears it). */
    @Patch(":id")
    @ApiOperation({ operationId: "updateAccount" })
    @ApiOkResponse({ type: AccountDto })
    @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
    public async update(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext,
        @Body() body: UpdateAccountDto
    ): Promise<Account> {
        return toAccountResponse(await this.accountsService.update(household.id, params.id, body));
    }

    /** Soft-deletes the account; refused with 409 `ACCOUNT_IN_USE` (and the expenses) while an expense uses it. */
    @Delete(":id")
    @ApiOperation({ operationId: "deleteAccount" })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse({ description: "The account is deleted." })
    @ApiErrorResponses(DomainErrorKind.NotFound, withErrorBody(DomainErrorKind.Conflict, AccountInUseResponseDto))
    public async delete(
        @Param() params: HouseholdResourceParamsDto,
        @CurrentHousehold() household: HouseholdContext
    ): Promise<void> {
        await this.accountsService.delete(household.id, params.id);
    }
}
