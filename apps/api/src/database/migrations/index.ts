import { createHouseholds } from "./202612081000-create-households";
import { createSettings } from "./202612081001-create-settings";
import { createParticipants } from "./202612081002-create-participants";
import { createAccounts } from "./202612081003-create-accounts";
import { createIncomes } from "./202612081004-create-incomes";
import { createFixedExpenses } from "./202612081005-create-fixed-expenses";
import { createVariableExpenses } from "./202612081006-create-variable-expenses";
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
    createVariableExpenses
];
