import { Service, signal } from "@angular/core";

import type { Banner } from "./banner";

/**
 * The global banners under the header ("the template is invalid", "last month is not finished"...). Pages and
 * services show and remove them by id; the shell renders them.
 */
@Service()
export class BannerService {
    private readonly bannersState = signal<readonly Banner[]>([]);

    public readonly banners = this.bannersState.asReadonly();

    /** Shows a banner, replacing the one with the same id. */
    public show(banner: Banner): void {
        this.bannersState.update((banners) => [...banners.filter((shown) => shown.id !== banner.id), banner]);
    }

    public remove(id: string): void {
        this.bannersState.update((banners) => banners.filter((banner) => banner.id !== id));
    }
}
