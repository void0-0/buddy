import type { EffectiveSettings } from "@buddy/contracts";

import { EffectiveSettingsReader } from "./effective-settings-reader";

/** {@link EffectiveSettingsReader} double for specs: the same effective settings for every scope. */
export class StaticEffectiveSettingsReader extends EffectiveSettingsReader {
    constructor(private readonly settings: EffectiveSettings) {
        super();
    }

    public async effective(): Promise<EffectiveSettings> {
        return Promise.resolve(this.settings);
    }
}
