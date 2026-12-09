import { createHouseholds } from "./202612081000-create-households";
import { createSettings } from "./202612081001-create-settings";
import { createParticipants } from "./202612081002-create-participants";
import { createAccounts } from "./202612081003-create-accounts";
import { createIncomes } from "./202612081004-create-incomes";
import { createFixedExpenses } from "./202612081005-create-fixed-expenses";
import { createVariableExpenses } from "./202612081006-create-variable-expenses";
import { createTemplates } from "./202612081007-create-templates";
import { createTemplateLines } from "./202612081008-create-template-lines";
import { createTemplateShares } from "./202612081009-create-template-shares";
import { createTemplateContributions } from "./202612081010-create-template-contributions";
import { createBudgetMonths } from "./202612081011-create-budget-months";
import { createBudgetMonthPaychecks } from "./202612081012-create-budget-month-paychecks";
import { createBudgetMonthLines } from "./202612081013-create-budget-month-lines";
import { moveModuleSettingsToHouseholds } from "./202612091000-move-module-settings-to-households";
import type { Migration } from "./migration";

/**
 * Every migration, in the order they run. To add one, create `<yyyyMMddHHmm>-<description>.ts` in this folder,
 * exporting a {@link Migration} whose `name` is the file name without extension, and append it here.
 */
export const MIGRATIONS: readonly Migration[] = [
    createHouseholds,
    createSettings,
    createParticipants,
    createAccounts,
    createIncomes,
    createFixedExpenses,
    createVariableExpenses,
    createTemplates,
    createTemplateLines,
    createTemplateShares,
    createTemplateContributions,
    createBudgetMonths,
    createBudgetMonthPaychecks,
    createBudgetMonthLines,
    moveModuleSettingsToHouseholds
];
