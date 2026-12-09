import { DOCUMENT, inject, Service, signal } from "@angular/core";
import type { DestroyRef } from "@angular/core";
import { Router } from "@angular/router";

import { BUDDY_MODULES } from "../modules/buddy-module";
import type { BuddyShortcut } from "../modules/buddy-module";

/** How long the second key of a sequence is awaited after the first, in milliseconds. */
export const SHORTCUT_SEQUENCE_TIMEOUT_MS = 1500;

/** The key that opens the shortcuts help. */
export const SHORTCUTS_HELP_KEY = "?";

/** The shell's own shortcuts: the household and app pages. The modules add theirs after. */
export const SHELL_SHORTCUTS: readonly BuddyShortcut[] = [
    { keys: ["g", "h"], labelKey: "nav.households", route: "/households" },
    { keys: ["g", "p"], labelKey: "nav.participants", route: "/participants" },
    { keys: ["g", "a"], labelKey: "nav.accounts", route: "/accounts" },
    { keys: ["g", "s"], labelKey: "nav.settings", route: "/settings" }
];

/** Elements whose typing must never trigger a shortcut. */
const EDITABLE_SELECTOR = "input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='combobox']";

/** Open dialogs keep their keys to themselves. */
const DIALOG_SELECTOR = "[role='dialog'], [role='alertdialog']";

/**
 * Keyboard navigation: two-key sequences (`g m` opens the months...) from {@link SHELL_SHORTCUTS} and the modules,
 * and `?` for the help listing them. Keys typed in a field, in an open dialog or with a modifier are ignored.
 */
@Service()
export class KeyboardShortcuts {
    private readonly document = inject(DOCUMENT);
    private readonly modules = inject(BUDDY_MODULES);
    private readonly router = inject(Router);
    private readonly helpOpenState = signal(false);
    private pendingKey: string | null = null;
    private pendingTimer: ReturnType<typeof setTimeout> | undefined;

    /** Every shortcut, the shell's first. */
    public readonly shortcuts: readonly BuddyShortcut[] = [
        ...SHELL_SHORTCUTS,
        ...this.modules.flatMap((module) => module.shortcuts ?? [])
    ];

    /** Whether the shortcuts help is open. */
    public readonly helpOpen = this.helpOpenState.asReadonly();

    public closeHelp(): void {
        this.helpOpenState.set(false);
    }

    /** Handles one key press; returns whether it was a shortcut. */
    public handle(event: KeyboardEvent): boolean {
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || this.isIgnoredTarget(event)) {
            return false;
        }
        const key = event.key.toLowerCase();
        if (this.pendingKey !== null) {
            const first = this.pendingKey;
            this.clearPending();
            const shortcut = this.shortcuts.find(
                (candidate) => candidate.keys[0] === first && candidate.keys[1] === key
            );
            if (shortcut !== undefined) {
                event.preventDefault();
                void this.router.navigateByUrl(shortcut.route);
                return true;
            }
        }
        if (event.key === SHORTCUTS_HELP_KEY) {
            event.preventDefault();
            this.helpOpenState.set(true);
            return true;
        }
        if (this.shortcuts.some((shortcut) => shortcut.keys[0] === key)) {
            this.pendingKey = key;
            this.pendingTimer = setTimeout(() => {
                this.clearPending();
            }, SHORTCUT_SEQUENCE_TIMEOUT_MS);
            return true;
        }
        return false;
    }

    public openHelp(): void {
        this.helpOpenState.set(true);
    }

    /** Listens to the document's key presses until `destroyRef` is destroyed (the shell does it once). */
    public start(destroyRef: DestroyRef): void {
        const listener = (event: KeyboardEvent): void => {
            this.handle(event);
        };
        this.document.addEventListener("keydown", listener);
        destroyRef.onDestroy(() => {
            this.document.removeEventListener("keydown", listener);
            this.clearPending();
        });
    }

    private clearPending(): void {
        this.pendingKey = null;
        clearTimeout(this.pendingTimer);
        this.pendingTimer = undefined;
    }

    private isIgnoredTarget(event: KeyboardEvent): boolean {
        const target = event.target;
        if (!(target instanceof Element)) {
            return false;
        }
        return target.closest(EDITABLE_SELECTOR) !== null || target.closest(DIALOG_SELECTOR) !== null;
    }
}
