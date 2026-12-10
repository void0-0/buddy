import { WIDE_SCREEN_QUERY } from "../app/core/navigation/side-nav-state.service";

/** The part of a `MediaQueryList` the app reads. */
interface FakeMediaQueryList {
    readonly addEventListener: (type: "change", listener: ScreenListener) => void;
    readonly matches: boolean;
    readonly removeEventListener: (type: "change", listener: ScreenListener) => void;
}

type ScreenListener = (event: Pick<MediaQueryListEvent, "matches">) => void;

/**
 * A screen whose width a spec controls (jsdom has no `matchMedia`): the side navigation's `md` query
 * ({@link WIDE_SCREEN_QUERY}) matches while it is wide and reports each resize; every other query never matches.
 * Install it before the first service reading the screen is created, and call {@link FakeScreen.uninstall} after the
 * spec.
 */
export class FakeScreen {
    private readonly listeners = new Set<ScreenListener>();

    constructor(private wide: boolean) {}

    /** Removes the installed `matchMedia`. */
    public static uninstall(): void {
        Reflect.deleteProperty(window, "matchMedia");
    }

    public install(): void {
        Object.defineProperty(window, "matchMedia", {
            configurable: true,
            value: (query: string): FakeMediaQueryList => {
                const tracked = query === WIDE_SCREEN_QUERY;
                return {
                    addEventListener: (_type: "change", listener: ScreenListener) => {
                        if (tracked) {
                            this.listeners.add(listener);
                        }
                    },
                    matches: tracked && this.wide,
                    removeEventListener: (_type: "change", listener: ScreenListener) => {
                        this.listeners.delete(listener);
                    }
                };
            },
            writable: true
        });
    }

    public resize(wide: boolean): void {
        this.wide = wide;
        for (const listener of this.listeners) {
            listener({ matches: wide });
        }
    }
}
