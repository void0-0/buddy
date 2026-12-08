import { inject, Service } from "@angular/core";
import { Api, getSetupStatus } from "@buddy/api-client";

/**
 * Whether the initial setup (creating the first household) is still needed. Once it is done it stays done (the API
 * always keeps an active household), so only a `false` answer is cached.
 */
@Service()
export class SetupStatusService {
    private readonly api = inject(Api);
    private setupDone = false;

    public async isSetupRequired(): Promise<boolean> {
        if (this.setupDone) {
            return false;
        }
        const { setupRequired } = await this.api.invoke(getSetupStatus);
        this.setupDone = !setupRequired;
        return setupRequired;
    }

    /** Forgets a "setup done" answer: the API said no household exists any more (`HOUSEHOLD_SETUP_REQUIRED`). */
    public reset(): void {
        this.setupDone = false;
    }

    /** Records that the setup was just completed, so the next navigation does not ask the API again. */
    public markDone(): void {
        this.setupDone = true;
    }
}
