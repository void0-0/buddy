import type { EntityId } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { HouseholdArchivedException } from "./exceptions/household-archived.exception";
import { LastActiveHouseholdException } from "./exceptions/last-active-household.exception";

/**
 * A household: its own participants, accounts and budget. An archived household is read-only, except for being
 * unarchived or deleted. Once the setup created the first household, at least one household always stays active:
 * archiving or deleting the last active one is refused.
 */
export class Household {
    public archivedAt!: Date | null;
    public id!: EntityId;
    public name!: string;

    private static assertAnotherActiveHouseholdRemains(activeHouseholdCount: number): void {
        if (activeHouseholdCount <= 1) {
            throw new LastActiveHouseholdException();
        }
    }

    /**
     * Archives the household at `now`, and says whether it changed: archiving an archived household changes nothing.
     * `activeHouseholdCount` is the number of active households, this one included, read in the same transaction.
     */
    public archive(now: Date, activeHouseholdCount: number): boolean {
        if (this.isArchived()) {
            return false;
        }
        Household.assertAnotherActiveHouseholdRemains(activeHouseholdCount);
        this.archivedAt = now;
        return true;
    }

    /**
     * Throws when the household cannot be deleted: it is the last active one. An archived household can be deleted.
     * `activeHouseholdCount` is the number of active households, this one included.
     */
    public assertDeletable(activeHouseholdCount: number): void {
        if (!this.isArchived()) {
            Household.assertAnotherActiveHouseholdRemains(activeHouseholdCount);
        }
    }

    /** Throws {@link HouseholdArchivedException} when the household is archived. */
    public assertWritable(): void {
        if (this.isArchived()) {
            throw new HouseholdArchivedException();
        }
    }

    public isArchived(): boolean {
        return isDefined(this.archivedAt);
    }

    public rename(name: string): void {
        this.assertWritable();
        this.name = name;
    }

    /** Makes the household active again, and says whether it changed: unarchiving an active one changes nothing. */
    public unarchive(): boolean {
        if (!this.isArchived()) {
            return false;
        }
        this.archivedAt = null;
        return true;
    }
}
