import { computed, DestroyRef, effect, inject, resource } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router } from "@angular/router";
import { Api, getTemplate, listBudgetMonths } from "@buddy/api-client";
import { filter, map } from "rxjs/operators";

import { AppConfigService } from "../../core/app-config/app-config.service";
import { BannerService } from "../../core/banners/banner.service";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { formatDate } from "../../core/i18n/format-date";
import { LanguageService } from "../../core/i18n/language.service";
import { RealtimeService } from "../../core/realtime/realtime.service";

/** Id of the banner shown while the template is invalid. */
export const TEMPLATE_INVALID_BANNER_ID = "monthly-budget-template-invalid";

/** Id of the banner shown while a past month is not finished. */
export const LATE_MONTH_BANNER_ID = "monthly-budget-late-month";

/** Route of the template editor. */
const TEMPLATE_ROUTE = "/monthly-budget/template";

/** Route of the Months page. */
const MONTHS_ROUTE = "/monthly-budget/months";

/**
 * The global banners of the monthly budget, on every page of the shell: "the template is invalid, the next month will
 * not be generated" (with the overloaded Budou and a link to the template) and "last month is not finished" (a link to
 * the oldest late month). They follow the changes made anywhere, and stay hidden while the household is archived
 * (nothing is generated or ticked there). The template banner is not shown on the template editor, which has its own
 * summary. Call it once in the shell's injection context.
 */
export function watchMonthlyBudgetBanners(): void {
    const api = inject(Api);
    const appConfig = inject(AppConfigService);
    const banners = inject(BannerService);
    const households = inject(HouseholdContextService);
    const language = inject(LanguageService);
    const router = inject(Router);
    const onTemplatePage = toSignal(
        router.events.pipe(
            filter((event) => event instanceof NavigationEnd),
            map(() => isTemplateUrl(router.url))
        ),
        { initialValue: isTemplateUrl(router.url) }
    );

    const householdId = computed(() => (households.isReadOnly() ? undefined : households.current()?.id));
    const template = resource({
        loader: async ({ params }) => api.invoke(getTemplate, { householdId: params }),
        params: householdId
    });
    const months = resource({
        loader: async ({ params }) => api.invoke(listBudgetMonths, { householdId: params }),
        params: householdId
    });

    inject(RealtimeService).watch({
        destroyRef: inject(DestroyRef),
        entities: [
            "template",
            "income",
            "fixedExpense",
            "variableExpense",
            "participant",
            "account",
            "setting",
            "budgetMonth",
            "budgetMonthLine"
        ],
        reload: () => {
            template.reload();
            months.reload();
        },
        silent: true
    });

    effect(() => {
        const invalid = householdId() !== undefined && template.hasValue() && template.value().validation.length > 0;
        if (!invalid || onTemplatePage()) {
            banners.remove(TEMPLATE_INVALID_BANNER_ID);
            return;
        }
        banners.show({
            actions: [{ labelKey: "monthlyBudgetBanners.templateInvalid.action", link: TEMPLATE_ROUTE }],
            budou: "overloaded",
            id: TEMPLATE_INVALID_BANNER_ID,
            messageKey: "monthlyBudgetBanners.templateInvalid.message",
            tone: "destructive"
        });
    });

    effect(() => {
        const late =
            householdId() !== undefined && months.hasValue()
                ? months.value().months.find((summary) => summary.status === "late")
                : undefined;
        if (late === undefined) {
            banners.remove(LATE_MONTH_BANNER_ID);
            return;
        }
        banners.show({
            actions: [
                {
                    labelKey: "monthlyBudgetBanners.lateMonth.action",
                    link: MONTHS_ROUTE,
                    queryParams: { month: late.month }
                }
            ],
            id: LATE_MONTH_BANNER_ID,
            messageKey: "monthlyBudgetBanners.lateMonth.message",
            params: { month: formatDate(late.month, "MMMM yyyy", language.language(), appConfig.config().timeZone) },
            tone: "warning"
        });
    });
}

/** Whether a router URL is the template editor's. */
function isTemplateUrl(url: string): boolean {
    return url === TEMPLATE_ROUTE || url.startsWith(`${TEMPLATE_ROUTE}?`) || url.startsWith(`${TEMPLATE_ROUTE}#`);
}
