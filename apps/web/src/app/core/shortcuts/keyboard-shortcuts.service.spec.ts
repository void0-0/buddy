import { DestroyRef } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { provideBuddyModules } from "../modules/buddy-module";
import type { BuddyModule } from "../modules/buddy-module";
import { SideNavState } from "../navigation/side-nav-state.service";
import { KeyboardShortcuts, SHORTCUT_SEQUENCE_TIMEOUT_MS } from "./keyboard-shortcuts.service";

const MODULE: BuddyModule = {
    icon: "<svg></svg>",
    id: "monthly-budget",
    labelKey: "modules.monthlyBudget.name",
    loadChildren: async () => Promise.resolve([]),
    route: "monthly-budget",
    settingsRoute: "monthly-budget/settings",
    shortcuts: [{ keys: ["g", "m"], labelKey: "modules.monthlyBudget.pages.months", route: "/monthly-budget/months" }],
    views: []
};

function press(key: string, target: EventTarget = document.body, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, ...init });
    target.dispatchEvent(event);
    return event;
}

describe("the keyboard shortcuts", () => {
    let navigate: ReturnType<typeof vi.spyOn>;
    let shortcuts: KeyboardShortcuts;
    let toggleNav: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
        vi.useFakeTimers();
        toggleNav = vi.fn<() => void>();
        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                provideBuddyModules([MODULE]),
                { provide: SideNavState, useValue: { toggleCollapsed: toggleNav } }
            ]
        });
        navigate = vi.spyOn(TestBed.inject(Router), "navigateByUrl").mockResolvedValue(true);
        shortcuts = TestBed.inject(KeyboardShortcuts);
        shortcuts.start(TestBed.inject(DestroyRef));
    });

    afterEach(() => {
        vi.useRealTimers();
        document.body.innerHTML = "";
    });

    it("lists the shell's shortcuts, the navigation toggle, then the modules'", () => {
        expect.hasAssertions();
        expect(shortcuts.shortcuts.map((shortcut) => shortcut.keys.join(" "))).toStrictEqual([
            "g h",
            "g p",
            "g a",
            "g s",
            "g n",
            "g m"
        ]);
    });

    it("collapses or expands the side navigation with g n, without navigating", () => {
        expect.hasAssertions();

        press("g");
        const second = press("n");

        expect(toggleNav).toHaveBeenCalledTimes(1);
        expect(second.defaultPrevented).toBe(true);
        expect(navigate).not.toHaveBeenCalled();
    });

    it("navigates on a two-key sequence", () => {
        expect.hasAssertions();

        press("g");
        const second = press("m");

        expect(navigate).toHaveBeenCalledExactlyOnceWith("/monthly-budget/months");
        expect(second.defaultPrevented).toBe(true);
        expect(toggleNav).not.toHaveBeenCalled();
    });

    it("forgets the first key after a while", () => {
        expect.hasAssertions();

        press("g");
        vi.advanceTimersByTime(SHORTCUT_SEQUENCE_TIMEOUT_MS + 1);
        press("m");

        expect(navigate).not.toHaveBeenCalled();
    });

    it("never fires while typing in a field, in a dialog or with a modifier", () => {
        expect.hasAssertions();

        document.body.innerHTML = `<input id="field" /><div role="dialog"><button id="in-dialog"></button></div>`;
        const input = required(document.querySelector("#field"), "field");
        const inDialog = required(document.querySelector("#in-dialog"), "dialog button");
        press("g", input);
        press("m", input);
        press("g", inDialog);
        press("m", inDialog);
        press("g", document.body, { ctrlKey: true });
        press("m");

        expect(navigate).not.toHaveBeenCalled();
    });

    it("opens the help with ?", () => {
        expect.hasAssertions();

        press("?");

        expect(shortcuts.helpOpen()).toBe(true);

        shortcuts.closeHelp();

        expect(shortcuts.helpOpen()).toBe(false);
    });
});
