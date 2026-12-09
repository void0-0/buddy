import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    input,
    signal
} from "@angular/core";
import { applyWhen, form, FormField, submit } from "@angular/forms/signals";
import {
    Api,
    createFixedExpense,
    createVariableExpense,
    deleteFixedExpense,
    deleteVariableExpense,
    listFixedExpenses,
    listVariableExpenses,
    updateFixedExpense,
    updateVariableExpense
} from "@buddy/api-client";
import { isConforming } from "@buddy/budget-core";
import { centsSchema, dayOfMonthRuleSchema, entityIdSchema, nameSchema } from "@buddy/contracts";
import type { Account, DayOfMonthRule, ExpenseKind } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucidePlus, lucideTrash2 } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmInput } from "@spartan-ng/helm/input";
import { HlmSkeleton } from "@spartan-ng/helm/skeleton";
import { type } from "arktype";

import { AmountInputComponent } from "../../core/amount-input/amount-input.component";
import { ConfirmDialogComponent } from "../../core/dialogs/confirm-dialog.component";
import { apiErrorMessageKey, toApiError } from "../../core/errors/api-error";
import { arkValidator } from "../../core/forms/ark-validator";
import { FieldErrorsComponent } from "../../core/forms/field-errors.component";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { householdResource } from "../../core/households/household-resource";
import { BuddyAmountPipe } from "../../core/i18n/buddy-amount.pipe";
import { InlineTextInputComponent } from "../../core/inline-edit/inline-text-input.component";
import { Notifier } from "../../core/notifications/notifier.service";
import { revertChange } from "../../core/optimistic/revert-change";
import { RealtimeService } from "../../core/realtime/realtime.service";
import { SelectComponent } from "../../core/select/select.component";
import type { SelectOption } from "../../core/select/select.component";
import { DueDaySelectComponent } from "../shared/due-day-select.component";
import { LastUsedAccount } from "../shared/last-used-account.service";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import { RowMessages } from "../shared/row-errors";
import { sortExpenses } from "./expenses";
import type { ExpenseChange, ExpenseItem } from "./expenses";

/** The due day a new fixed expense starts with: the 1st of the month (a variable one starts without). */
const NEW_FIXED_EXPENSE_DUE_DAY: DayOfMonthRule = { day: 1, kind: "day" };

/**
 * A new expense being typed. The amount (and the account, until one exists) is empty (`null`) until typed; the row is
 * validated once submitted, when an empty one is refused ("required").
 */
const expenseDraftSchema = type({
    accountId: entityIdSchema.or("null").narrow((accountId, ctx) => accountId !== null || ctx.mustBe("an account")),
    amountCents: centsSchema.or("null").narrow((amount, ctx) => amount !== null || ctx.mustBe("an amount")),
    dueDay: dayOfMonthRuleSchema.or("null"),
    name: nameSchema
});

type ExpenseDraft = typeof expenseDraftSchema.infer;

/**
 * The fixed or the variable expenses: name, amount, destination account and due day edited in place (autosave), a
 * quick-add row (the last account used, due on the 1st), delete with a confirmation. A fixed expense always
 * has a due day; a variable one may have none. An amount that does not follow the rounding is not saved: the amount
 * input proposes the rounded-up amount.
 */
@Component({
    selector: "buddy-expense-list",
    imports: [
        AmountInputComponent,
        BuddyAmountPipe,
        ConfirmDialogComponent,
        DueDaySelectComponent,
        FieldErrorsComponent,
        FormField,
        HlmButton,
        HlmInput,
        HlmSkeleton,
        InlineTextInputComponent,
        NgIcon,
        SelectComponent,
        TranslocoPipe
    ],
    templateUrl: "./expense-list.component.html",
    providers: [provideIcons({ lucidePlus, lucideTrash2 })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-3" }
})
export class ExpenseListComponent {
    protected readonly rounding = inject(MonthlyBudgetSettings).rounding;
    private readonly api = inject(Api);
    private readonly households = inject(HouseholdContextService);
    private readonly lastUsedAccount = inject(LastUsedAccount);
    private readonly notifier = inject(Notifier);
    private readonly settings = inject(MonthlyBudgetSettings);

    public readonly accounts = input.required<readonly Account[]>();
    public readonly kind = input.required<ExpenseKind>();
    public readonly readOnly = input(false, { transform: booleanAttribute });

    protected readonly expenses = householdResource(async (api, householdId): Promise<ExpenseItem[]> =>
        this.kind() === "fixed"
            ? api.invoke(listFixedExpenses, { householdId })
            : api.invoke(listVariableExpenses, { householdId })
    );
    protected readonly sorted = computed(() => sortExpenses(this.expenses.hasValue() ? this.expenses.value() : []));
    protected readonly totalCents = computed(() =>
        this.sorted().reduce((total, expense) => total + expense.amountCents, 0)
    );
    protected readonly accountOptions = computed((): SelectOption[] =>
        this.accounts()
            .toSorted((a, b) => a.name.localeCompare(b.name))
            .map((account) => ({ label: account.name, value: account.id }))
    );
    protected readonly errors = new RowMessages<string>();
    protected readonly suggestions = new RowMessages<number>();
    protected readonly toDelete = signal<ExpenseItem | null>(null);
    protected readonly deleting = signal(false);

    protected readonly draft = signal<ExpenseDraft>({ accountId: null, amountCents: null, dueDay: null, name: "" });
    /** The quick-add row is validated once submitted, so an empty row losing the focus shows no error. */
    protected readonly submitted = signal(false);
    protected readonly draftForm = form(this.draft, (path) => {
        applyWhen(path, () => this.submitted(), arkValidator(expenseDraftSchema));
    });
    protected readonly adding = signal(false);
    protected readonly addErrorKey = signal<string | null>(null);
    protected readonly addSuggestion = signal<number | null>(null);
    private readonly draftAccountTouched = signal(false);
    private readonly draftDueDayTouched = signal(false);

    /** The account of the next expense: the one picked, else the last used, else the first. */
    protected readonly draftAccountId = computed((): string | null => {
        if (this.draftAccountTouched()) {
            return this.draft().accountId;
        }
        const householdId = this.households.current()?.id;
        const remembered = householdId === undefined ? null : this.lastUsedAccount.read(householdId);
        const accounts = this.accountOptions();
        return accounts.find((account) => account.value === remembered)?.value ?? accounts[0]?.value ?? null;
    });

    /** The due day of the next expense: the one picked, else the 1st for a fixed expense and none for a variable one. */
    protected readonly draftDueDay = computed((): DayOfMonthRule | null => {
        if (this.draftDueDayTouched()) {
            return this.draft().dueDay;
        }
        return this.kind() === "fixed" ? NEW_FIXED_EXPENSE_DUE_DAY : null;
    });

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["fixedExpense", "variableExpense"],
            reload: () => {
                this.expenses.reload();
            }
        });
    }

    public async add(event: Event): Promise<void> {
        event.preventDefault();
        const householdId = this.households.current()?.id;
        if (householdId === undefined) {
            return;
        }
        this.addErrorKey.set(null);
        this.draft.update((draft) => ({ ...draft, accountId: this.draftAccountId(), dueDay: this.draftDueDay() }));
        this.submitted.set(true);
        await submit(this.draftForm, async () => {
            const { accountId, amountCents, dueDay, name } = this.draft();
            if (accountId === null || amountCents === null || !isConforming(amountCents, this.rounding())) {
                return;
            }
            this.adding.set(true);
            try {
                const expense = await this.create(householdId, { accountId, amountCents, dueDay, name: name.trim() });
                this.expenses.update((expenses) => [...(expenses ?? []), expense]);
                this.lastUsedAccount.remember(householdId, accountId);
                this.draftAccountTouched.set(false);
                this.draftDueDayTouched.set(false);
                this.addSuggestion.set(null);
                this.draft.set({ accountId: null, amountCents: null, dueDay: null, name: "" });
                this.draftForm().reset();
                this.submitted.set(false);
            } catch (error) {
                const apiError = toApiError(error);
                if (apiError.kind === "amountNotRounded") {
                    this.addSuggestion.set(apiError.body.suggestedCents);
                    this.settings.reload();
                } else {
                    this.addErrorKey.set(apiErrorMessageKey(apiError));
                }
            } finally {
                this.adding.set(false);
            }
        });
    }

    public async confirmDelete(): Promise<void> {
        const expense = this.toDelete();
        if (expense === null) {
            return;
        }
        this.deleting.set(true);
        try {
            const params = { householdId: expense.householdId, id: expense.id };
            await (this.kind() === "fixed"
                ? this.api.invoke(deleteFixedExpense, params)
                : this.api.invoke(deleteVariableExpense, params));
            this.expenses.update((expenses) => (expenses ?? []).filter((candidate) => candidate.id !== expense.id));
            this.notifier.success("expenses.deleted", { name: expense.name });
        } catch (error) {
            this.notifier.error(error);
        } finally {
            this.deleting.set(false);
            this.toDelete.set(null);
        }
    }

    /** Saves a change of an expense, optimistically; an amount must follow the rounding first. */
    public async save(expense: ExpenseItem, change: ExpenseChange): Promise<void> {
        if (change.amountCents !== undefined && !isConforming(change.amountCents, this.rounding())) {
            return;
        }
        this.errors.clear(expense.id);
        this.suggestions.clear(expense.id);
        this.expenses.update((expenses) =>
            (expenses ?? []).map((candidate) => (candidate.id === expense.id ? { ...candidate, ...change } : candidate))
        );
        try {
            await this.update(expense, change);
            if (change.accountId !== undefined) {
                this.lastUsedAccount.remember(expense.householdId, change.accountId);
            }
        } catch (error) {
            this.expenses.update((expenses) => revertChange(expenses, expense, change));
            const apiError = toApiError(error);
            if (apiError.kind === "amountNotRounded") {
                this.suggestions.set(expense.id, apiError.body.suggestedCents);
                this.settings.reload();
            } else {
                this.errors.set(expense.id, apiErrorMessageKey(apiError));
            }
        }
    }

    protected changeDraftAccount(accountId: string): void {
        this.draftAccountTouched.set(true);
        this.draft.update((draft) => ({ ...draft, accountId }));
    }

    protected changeDraftDueDay(dueDay: DayOfMonthRule | null): void {
        this.draftDueDayTouched.set(true);
        this.draft.update((draft) => ({ ...draft, dueDay }));
    }

    protected async rename(expense: ExpenseItem, name: string | null): Promise<void> {
        if (name !== null) {
            await this.save(expense, { name });
        }
    }

    private async create(
        householdId: string,
        body: { accountId: string; amountCents: number; dueDay: DayOfMonthRule | null; name: string }
    ): Promise<ExpenseItem> {
        if (this.kind() === "variable") {
            return this.api.invoke(createVariableExpense, { body, householdId });
        }
        const { dueDay } = body;
        return this.api.invoke(createFixedExpense, {
            body: { ...body, dueDay: dueDay ?? { day: 1, kind: "day" } },
            householdId
        });
    }

    private async update(expense: ExpenseItem, change: ExpenseChange): Promise<ExpenseItem> {
        const params = { householdId: expense.householdId, id: expense.id };
        if (this.kind() === "variable") {
            return this.api.invoke(updateVariableExpense, { ...params, body: change });
        }
        const { dueDay, ...rest } = change;
        return this.api.invoke(updateFixedExpense, { ...params, body: dueDay === null ? rest : { ...rest, dueDay } });
    }
}
