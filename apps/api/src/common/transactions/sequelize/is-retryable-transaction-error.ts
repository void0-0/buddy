import { isDefined } from "@recursyve/nice-ts-utils";

/** MySQL `ER_LOCK_DEADLOCK` and `ER_LOCK_WAIT_TIMEOUT`: the transaction lost a lock conflict and can be run again. */
const RETRYABLE_ERRNOS = new Set([1205, 1213]);

/**
 * Whether a failed unit of work lost a lock conflict (deadlock or lock wait timeout), so running it again in a new
 * transaction may succeed. Reads the MySQL `errno` of the error or of the driver error Sequelize wraps.
 */
export function isRetryableTransactionError(error: unknown): boolean {
    if (typeof error !== "object" || !isDefined(error)) {
        return false;
    }
    return [error, ...causesOf(error)].some((candidate) => RETRYABLE_ERRNOS.has(errnoOf(candidate) as number));
}

function causesOf(error: object): unknown[] {
    return ["parent", "original"].map((key) => (key in error ? (error as Record<string, unknown>)[key] : undefined));
}

function errnoOf(value: unknown): unknown {
    return typeof value === "object" && isDefined(value) && "errno" in value ? value.errno : undefined;
}
