import { inject, Service } from "@angular/core";
import { TranslocoService } from "@jsverse/transloco";
import { toast } from "@spartan-ng/brain/sonner";

/** Tells the user about changes to the current household made elsewhere. */
@Service()
export class HouseholdNotifier {
    private readonly transloco = inject(TranslocoService);

    /** The current household was deleted in another session: another household is now current. */
    public notifyCurrentDeleted(): void {
        toast(this.transloco.translate("household.currentDeleted"), { id: "household-current-deleted" });
    }
}
