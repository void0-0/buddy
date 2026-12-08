import type {
    Account,
    AccountInUseResponse,
    AmountNotRoundedResponse,
    AppConfigResponse,
    AutoBalanceProposal,
    AutoBalanceRequest,
    BudgetMonthDetail,
    BudgetMonthListResponse,
    CreateAccountRequest,
    CreateFixedExpenseRequest,
    CreateHouseholdRequest,
    CreateIncomeRequest,
    CreateParticipantRequest,
    CreateVariableExpenseRequest,
    DomainErrorResponse,
    FixedExpense,
    HealthStatus,
    HealthUnavailableResponse,
    Household,
    Income,
    Participant,
    RoundingImpactRequest,
    RoundingImpactResponse,
    SettingsResponse,
    SetupStatusResponse,
    TemplateInvalidResponse,
    TemplateResponse,
    TemplateUpdateInvalidResponse,
    TemplateVersionConflictResponse,
    UpdateAccountRequest,
    UpdateBudgetMonthLineRequest,
    UpdateFixedExpenseRequest,
    UpdateHouseholdRequest,
    UpdateIncomeRequest,
    UpdateParticipantRequest,
    UpdateSettingsRequest,
    UpdateTemplateRequest,
    UpdateVariableExpenseRequest,
    ValidationErrorResponse,
    VariableExpense
} from "@buddy/contracts";

import type {
    AccountDto,
    AccountInUseResponseDto,
    AmountNotRoundedResponseDto,
    AppConfigResponseDto,
    AutoBalanceDto,
    AutoBalanceProposalDto,
    BudgetMonthDetailDto,
    BudgetMonthListResponseDto,
    CreateAccountDto,
    CreateFixedExpenseDto,
    CreateHouseholdDto,
    CreateIncomeDto,
    CreateParticipantDto,
    CreateVariableExpenseDto,
    DomainErrorResponseDto,
    FixedExpenseDto,
    HealthStatusDto,
    HealthUnavailableResponseDto,
    HouseholdDto,
    IncomeDto,
    ParticipantDto,
    RoundingImpactRequestDto,
    RoundingImpactResponseDto,
    SettingsResponseDto,
    SetupStatusDto,
    TemplateInvalidResponseDto,
    TemplateResponseDto,
    TemplateUpdateInvalidResponseDto,
    TemplateVersionConflictResponseDto,
    UpdateAccountDto,
    UpdateBudgetMonthLineDto,
    UpdateFixedExpenseDto,
    UpdateHouseholdDto,
    UpdateIncomeDto,
    UpdateParticipantDto,
    UpdateSettingsDto,
    UpdateTemplateDto,
    UpdateVariableExpenseDto,
    ValidationErrorResponseDto,
    VariableExpenseDto
} from "../src/index";

/**
 * The generated models must describe exactly the shapes of `@buddy/contracts`. This file has no runtime code: the
 * type-check (`bun run build`) fails when a generated model drifts from its contract.
 */
export type ContractsFidelity = [
    Expect<Equivalent<HouseholdDto, Household>>,
    Expect<Equivalent<CreateHouseholdDto, CreateHouseholdRequest>>,
    Expect<Equivalent<UpdateHouseholdDto, UpdateHouseholdRequest>>,
    Expect<Equivalent<SetupStatusDto, SetupStatusResponse>>,
    Expect<Equivalent<ParticipantDto, Participant>>,
    Expect<Equivalent<CreateParticipantDto, CreateParticipantRequest>>,
    Expect<Equivalent<UpdateParticipantDto, UpdateParticipantRequest>>,
    Expect<Equivalent<AccountDto, Account>>,
    Expect<Equivalent<CreateAccountDto, CreateAccountRequest>>,
    Expect<Equivalent<UpdateAccountDto, UpdateAccountRequest>>,
    Expect<Equivalent<IncomeDto, Income>>,
    Expect<Equivalent<CreateIncomeDto, CreateIncomeRequest>>,
    Expect<Equivalent<UpdateIncomeDto, UpdateIncomeRequest>>,
    Expect<Equivalent<FixedExpenseDto, FixedExpense>>,
    Expect<Equivalent<CreateFixedExpenseDto, CreateFixedExpenseRequest>>,
    Expect<Equivalent<UpdateFixedExpenseDto, UpdateFixedExpenseRequest>>,
    Expect<Equivalent<VariableExpenseDto, VariableExpense>>,
    Expect<Equivalent<CreateVariableExpenseDto, CreateVariableExpenseRequest>>,
    Expect<Equivalent<UpdateVariableExpenseDto, UpdateVariableExpenseRequest>>,
    Expect<Equivalent<TemplateResponseDto, TemplateResponse>>,
    Expect<Equivalent<UpdateTemplateDto, UpdateTemplateRequest>>,
    Expect<Equivalent<AutoBalanceDto, AutoBalanceRequest>>,
    Expect<Equivalent<AutoBalanceProposalDto, AutoBalanceProposal>>,
    Expect<Equivalent<BudgetMonthListResponseDto, BudgetMonthListResponse>>,
    Expect<Equivalent<BudgetMonthDetailDto, BudgetMonthDetail>>,
    Expect<Equivalent<UpdateBudgetMonthLineDto, UpdateBudgetMonthLineRequest>>,
    Expect<Equivalent<SettingsResponseDto, SettingsResponse>>,
    Expect<Equivalent<UpdateSettingsDto, UpdateSettingsRequest>>,
    Expect<Equivalent<RoundingImpactRequestDto, RoundingImpactRequest>>,
    Expect<Equivalent<RoundingImpactResponseDto, RoundingImpactResponse>>,
    Expect<Equivalent<AppConfigResponseDto, AppConfigResponse>>,
    Expect<Equivalent<HealthStatusDto, HealthStatus>>,
    Expect<Equivalent<HealthUnavailableResponseDto, HealthUnavailableResponse>>,
    Expect<Equivalent<DomainErrorResponseDto, DomainErrorResponse>>,
    Expect<Equivalent<ValidationErrorResponseDto, ValidationErrorResponse>>,
    Expect<Equivalent<AmountNotRoundedResponseDto, AmountNotRoundedResponse>>,
    Expect<Equivalent<TemplateVersionConflictResponseDto, TemplateVersionConflictResponse>>,
    Expect<Equivalent<TemplateInvalidResponseDto, TemplateInvalidResponse>>,
    Expect<Equivalent<TemplateUpdateInvalidResponseDto, TemplateUpdateInvalidResponse>>,
    Expect<Equivalent<AccountInUseResponseDto, AccountInUseResponse>>
];

/**
 * The fidelity check must stay strict: each of these comparisons has to fail. If one starts compiling, the
 * `@ts-expect-error` above it becomes unused and the type-check fails.
 */
export type EquivalentNegativeCases = [
    // @ts-expect-error an extra optional key must not pass
    Expect<Equivalent<{ a: string; b?: string }, { a: string }>>,
    // @ts-expect-error an extra optional key in a nested object must not pass
    Expect<Equivalent<{ a: { b: string; c?: string } }, { a: { b: string } }>>,
    // @ts-expect-error an extra optional key in an array element must not pass
    Expect<Equivalent<{ a: { b: string; c?: string }[] }, { a: { b: string }[] }>>,
    // @ts-expect-error an extra optional key in a union member must not pass
    Expect<Equivalent<{ k: "x"; c?: string } | { k: "y" }, { k: "x" } | { k: "y" }>>,
    // @ts-expect-error an any field must not pass
    Expect<Equivalent<{ a: AnyValue }, { a: string }>>,
    // @ts-expect-error an any nested in an array must not pass
    Expect<Equivalent<{ a: AnyValue[] }, { a: string[] }>>,
    // @ts-expect-error a missing key must not pass
    Expect<Equivalent<{ a: string }, { a: string; b: string }>>,
    // @ts-expect-error a dropped null must not pass
    Expect<Equivalent<{ a: string }, { a: string | null }>>,
    // @ts-expect-error a key that became optional must not pass
    Expect<Equivalent<{ a?: string }, { a: string }>>
];

/** The positive control: a union spelled differently, with the same members, is equivalent. */
export type EquivalentPositiveCases = [
    Expect<Equivalent<{ k: "x" | "y"; n: number }[], ({ k: "x"; n: number } | { k: "y"; n: number })[]>>
];

/** True when every member of the boolean union `T` is `true`. */
type AllTrue<T> = false extends T ? false : true;

/** `any`, for the negative cases that must reject it. */
// oxlint-disable-next-line typescript/no-explicit-any -- the negative cases need a real any
type AnyValue = any;

/** The element types of the array members of `T`. */
type ElementOf<T> = T extends readonly (infer E)[] ? E : never;

/**
 * True when `A` and `B` describe the same values with the same keys, at every depth: each is assignable to the other
 * (which catches a missing key, a dropped `null`, a changed optionality or literal), and {@link StrictlyCovered}
 * holds both ways (which catches an extra optional key and any `any`). A plain identity check is not used because
 * ArkType and the generator spell the same union differently: ArkType keeps one member per schema, the JSON Schema
 * merges members that differ only by a literal.
 */
type Equivalent<A, B> = [A] extends [B]
    ? [B] extends [A]
        ? [StrictlyCovered<A, B>, StrictlyCovered<B, A>] extends [true, true]
            ? true
            : false
        : false
    : false;

/** Compiles only when `T` is `true`. */
type Expect<T extends true> = T;

/** True when `T` is `any`. */
type IsAny<T> = 0 extends T & 1 ? true : false;

/** {@link StrictlyCovered} for a single union member `A` of the left side. */
type MemberCovered<A, B> = A extends readonly unknown[]
    ? StrictlyCovered<ElementOf<A>, ElementOf<B>>
    : A extends object
      ? SomeTrue<B extends readonly unknown[] ? false : B extends object ? SameShape<A, B> : false>
      : true;

/** True when the objects `A` and `B` have the same keys, each strictly covered. */
type SameShape<A, B> = [keyof A] extends [keyof B]
    ? [keyof B] extends [keyof A]
        ? AllTrue<{ [K in keyof A]-?: StrictlyCovered<A[K], B[K & keyof B]> }[keyof A]>
        : false
    : false;

/** True when at least one member of the boolean union `T` is `true`. */
type SomeTrue<T> = true extends T ? true : false;

/**
 * True when no part of `A` is `any` and every union member of `A` has a counterpart in `B` with exactly the same keys,
 * recursively through objects, arrays and unions.
 */
type StrictlyCovered<A, B> =
    IsAny<A> extends true
        ? false
        : IsAny<B> extends true
          ? false
          : AllTrue<A extends unknown ? MemberCovered<A, B> : never>;
