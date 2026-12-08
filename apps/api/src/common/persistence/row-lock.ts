/** How a locking read locks the rows it returns, until the end of its transaction. */
export const RowLock = {
    /** `FOR SHARE`: other transactions can still read and share-lock the rows, but not change them. */
    Share: "share",
    /** `FOR UPDATE`: other locking reads and writes of the rows wait. */
    Update: "update"
} as const;

export type RowLock = (typeof RowLock)[keyof typeof RowLock];
