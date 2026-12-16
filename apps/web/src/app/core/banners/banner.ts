import type { BudouState } from "../budou/budou.component";

/** A global banner, shown under the header until it is removed. */
export interface Banner {
    /** Optional buttons, in display order (Transloco label keys). */
    readonly actions?: readonly BannerAction[];
    /** Budou in this mood replaces the tone icon (the overloaded Budou of the invalid template). */
    readonly budou?: BudouState;
    /** Stable id: showing a banner with the same id replaces it. */
    readonly id: string;
    /** Transloco key of the message. */
    readonly messageKey: string;
    /** Values interpolated into the message. */
    readonly params?: Readonly<Record<string, number | string>>;
    readonly tone: BannerTone;
}

/** A button of a banner: a router link or a callback. */
export type BannerAction =
    | {
          readonly labelKey: string;
          readonly link: string;
          /** Query parameters of the link (`{ month: "2026-03" }`). */
          readonly queryParams?: Readonly<Record<string, string>>;
      }
    | { readonly labelKey: string; readonly run: () => unknown };

/** The tones of a global banner: the info blue for information, status colors for a success or a problem. */
export const BANNER_TONES = ["info", "success", "warning", "destructive"] as const;

export type BannerTone = (typeof BANNER_TONES)[number];
