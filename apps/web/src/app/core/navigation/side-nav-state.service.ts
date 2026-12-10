import { computed, DestroyRef, DOCUMENT, inject, Service, signal } from "@angular/core";
import { isDefined } from "@recursyve/nice-ts-utils";
import { type } from "arktype";

import { BrowserStorage } from "../storage/browser-storage.service";

/** `localStorage` key of whether the side navigation is collapsed (from `md` up). */
export const NAV_COLLAPSED_STORAGE_KEY = "buddy.nav.collapsed";

/** `localStorage` key of the ids of the open modules of the side navigation, as a JSON array. */
export const NAV_OPEN_MODULES_STORAGE_KEY = "buddy.nav.openModules";

/** Tailwind's `md` breakpoint: from there on, the side navigation pushes the content instead of covering it. */
export const WIDE_SCREEN_QUERY = "(min-width: 48rem)";

const storedOpenModulesSchema = type("string.json.parse").to("string[]");

/**
 * State of the side navigation: whether it is collapsed and which modules are open, both remembered per browser
 * through `BrowserStorage`. Below `md` the navigation always starts collapsed and expanding it covers the content
 * ({@link overlay}); the remembered collapsed state only applies from `md` up, and is never changed below it.
 */
@Service()
export class SideNavState {
    private readonly storage = inject(BrowserStorage);
    private readonly wideScreenQuery = this.matchWideScreen();
    private readonly wideScreen = signal(this.wideScreenQuery?.matches ?? true);
    private readonly wideCollapsed = signal(this.storage.read(NAV_COLLAPSED_STORAGE_KEY) === "true");
    private readonly narrowCollapsed = signal(true);
    private readonly openModulesState = signal<ReadonlySet<string>>(this.readOpenModules());

    /** Whether the navigation only shows its icons. */
    public readonly collapsed = computed(() => (this.wideScreen() ? this.wideCollapsed() : this.narrowCollapsed()));

    /** The ids of the open modules. */
    public readonly openModules = this.openModulesState.asReadonly();

    /** Whether the navigation is expanded over the content (below `md`). */
    public readonly overlay = computed(() => !this.wideScreen() && !this.narrowCollapsed());

    constructor() {
        this.followWideScreen(inject(DestroyRef));
    }

    /** Collapses the navigation when it covers the content; does nothing otherwise. */
    public closeOverlay(): void {
        this.narrowCollapsed.set(true);
    }

    /** Opens a module, never closing it: the module of the current page. */
    public revealModule(id: string): void {
        if (!this.openModulesState().has(id)) {
            this.writeOpenModules(new Set([...this.openModulesState(), id]));
        }
    }

    public toggleCollapsed(): void {
        if (!this.wideScreen()) {
            this.narrowCollapsed.update((collapsed) => !collapsed);
            return;
        }
        const collapsed = !this.wideCollapsed();
        this.wideCollapsed.set(collapsed);
        this.storage.write(NAV_COLLAPSED_STORAGE_KEY, String(collapsed));
    }

    public toggleModule(id: string): void {
        const open = new Set(this.openModulesState());
        if (open.has(id)) {
            open.delete(id);
        } else {
            open.add(id);
        }
        this.writeOpenModules(open);
    }

    private followWideScreen(destroyRef: DestroyRef): void {
        const query = this.wideScreenQuery;
        if (!isDefined(query)) {
            return;
        }
        const listener = (event: MediaQueryListEvent): void => {
            this.wideScreen.set(event.matches);
            this.narrowCollapsed.set(true);
        };
        query.addEventListener("change", listener);
        destroyRef.onDestroy(() => {
            query.removeEventListener("change", listener);
        });
    }

    private matchWideScreen(): MediaQueryList | null {
        const view = inject(DOCUMENT).defaultView;
        if (!isDefined(view) || typeof view.matchMedia !== "function") {
            return null;
        }
        return view.matchMedia(WIDE_SCREEN_QUERY);
    }

    private readOpenModules(): ReadonlySet<string> {
        const stored = this.storage.read(NAV_OPEN_MODULES_STORAGE_KEY);
        if (!isDefined(stored)) {
            return new Set();
        }
        const parsed = storedOpenModulesSchema(stored);
        return parsed instanceof type.errors ? new Set() : new Set(parsed);
    }

    private writeOpenModules(open: ReadonlySet<string>): void {
        this.openModulesState.set(open);
        this.storage.write(NAV_OPEN_MODULES_STORAGE_KEY, JSON.stringify([...open]));
    }
}
