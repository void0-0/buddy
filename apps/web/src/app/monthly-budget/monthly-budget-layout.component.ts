import { ChangeDetectionStrategy, Component } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import {
    lucideCalendarCheck,
    lucideLayoutGrid,
    lucideReceipt,
    lucideSettings2,
    lucideTrendingUp
} from "@ng-icons/lucide";

/** The monthly budget pages, in navigation order, with their icon and label key. */
const PAGES = [
    { icon: "lucideCalendarCheck", labelKey: "modules.monthlyBudget.pages.months", path: "months" },
    { icon: "lucideLayoutGrid", labelKey: "modules.monthlyBudget.pages.template", path: "template" },
    { icon: "lucideTrendingUp", labelKey: "modules.monthlyBudget.pages.incomes", path: "incomes" },
    { icon: "lucideReceipt", labelKey: "modules.monthlyBudget.pages.expenses", path: "expenses" },
    { icon: "lucideSettings2", labelKey: "modules.monthlyBudget.pages.settings", path: "settings" }
] as const;

/**
 * Frame of the monthly budget module: its page tabs, as a pill row above the page from `sm` up and as a fixed bottom
 * tab bar on phones (the page keeps room for it, safe area included).
 */
@Component({
    selector: "buddy-monthly-budget-layout",
    imports: [NgIcon, RouterLink, RouterLinkActive, RouterOutlet, TranslocoPipe],
    templateUrl: "./monthly-budget-layout.component.html",
    providers: [
        provideIcons({ lucideCalendarCheck, lucideLayoutGrid, lucideReceipt, lucideSettings2, lucideTrendingUp })
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:pb-0" }
})
export class MonthlyBudgetLayoutComponent {
    protected readonly pages = PAGES;
}
