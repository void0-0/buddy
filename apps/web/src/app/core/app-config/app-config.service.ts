import { inject, Service, signal } from "@angular/core";
import { Api, getAppConfig } from "@buddy/api-client";
import { appConfigResponseSchema } from "@buddy/contracts";
import type { AppConfigResponse } from "@buddy/contracts";
import { type } from "arktype";

/** What the app uses until the API answers, and if it cannot: the API's own defaults. */
export const DEFAULT_APP_CONFIG: AppConfigResponse = { currency: "CAD", timeZone: "America/Toronto" };

/**
 * The instance settings read from `GET /api/app-config`: the currency every amount is formatted in and the time zone
 * of every calendar computation. Loaded once at startup.
 */
@Service()
export class AppConfigService {
    private readonly api = inject(Api);
    private readonly configState = signal<AppConfigResponse>(DEFAULT_APP_CONFIG);

    public readonly config = this.configState.asReadonly();

    /** Loads the configuration; keeps the defaults when the API cannot be reached or answers an unexpected body. */
    public async load(): Promise<void> {
        try {
            const config = appConfigResponseSchema(await this.api.invoke(getAppConfig));
            if (!(config instanceof type.errors)) {
                this.configState.set(config);
            }
        } catch {
            // The API is unreachable: the defaults stay, and the pages show their own loading errors.
        }
    }
}
