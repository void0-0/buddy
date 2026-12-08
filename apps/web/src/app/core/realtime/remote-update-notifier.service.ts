import { inject, Service } from "@angular/core";
import { TranslocoService } from "@jsverse/transloco";
import { toast } from "@spartan-ng/brain/sonner";

/** How long the "updated by another session" toast stays, in milliseconds. */
const REMOTE_UPDATE_TOAST_DURATION_MS = 2500;

/** Shows the discreet "updated by another session" toast. */
@Service()
export class RemoteUpdateNotifier {
    private readonly transloco = inject(TranslocoService);

    public notify(): void {
        toast(this.transloco.translate("realtime.updatedElsewhere"), {
            duration: REMOTE_UPDATE_TOAST_DURATION_MS,
            id: "realtime-remote-update"
        });
    }
}
