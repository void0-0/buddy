import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it } from "vitest";

import { FakeScreen } from "../../../testing/fake-screen";
import { NAV_COLLAPSED_STORAGE_KEY, NAV_OPEN_MODULES_STORAGE_KEY, SideNavState } from "./side-nav-state.service";

function createState(screen: FakeScreen): SideNavState {
    screen.install();
    return TestBed.inject(SideNavState);
}

describe("the side navigation state", () => {
    afterEach(() => {
        localStorage.clear();
        FakeScreen.uninstall();
    });

    it("starts expanded with every module closed when nothing is remembered", () => {
        expect.hasAssertions();

        const state = createState(new FakeScreen(true));

        expect(state.collapsed()).toBe(false);
        expect([...state.openModules()]).toStrictEqual([]);
        expect(state.overlay()).toBe(false);
    });

    it("remembers the collapsed state and the open modules", () => {
        expect.hasAssertions();

        const state = createState(new FakeScreen(true));
        state.toggleCollapsed();
        state.toggleModule("household");
        state.toggleModule("settings");
        state.toggleModule("settings");

        expect(state.collapsed()).toBe(true);
        expect([...state.openModules()]).toStrictEqual(["household"]);
        expect(localStorage.getItem(NAV_COLLAPSED_STORAGE_KEY)).toBe("true");
        expect(localStorage.getItem(NAV_OPEN_MODULES_STORAGE_KEY)).toBe('["household"]');
    });

    it("reads the remembered state back", () => {
        expect.hasAssertions();

        localStorage.setItem(NAV_COLLAPSED_STORAGE_KEY, "true");
        localStorage.setItem(NAV_OPEN_MODULES_STORAGE_KEY, '["monthly-budget","settings"]');
        const state = createState(new FakeScreen(true));

        expect(state.collapsed()).toBe(true);
        expect([...state.openModules()]).toStrictEqual(["monthly-budget", "settings"]);
    });

    it("ignores remembered open modules it cannot read", () => {
        expect.hasAssertions();

        localStorage.setItem(NAV_OPEN_MODULES_STORAGE_KEY, "[1,");
        const state = createState(new FakeScreen(true));

        expect([...state.openModules()]).toStrictEqual([]);
    });

    it("reveals a module without ever closing it", () => {
        expect.hasAssertions();

        const state = createState(new FakeScreen(true));
        state.revealModule("monthly-budget");
        state.revealModule("monthly-budget");

        expect([...state.openModules()]).toStrictEqual(["monthly-budget"]);
        expect(localStorage.getItem(NAV_OPEN_MODULES_STORAGE_KEY)).toBe('["monthly-budget"]');
    });

    it("starts collapsed below md, whatever is remembered, and expands over the content without remembering it", () => {
        expect.hasAssertions();

        localStorage.setItem(NAV_COLLAPSED_STORAGE_KEY, "false");
        const state = createState(new FakeScreen(false));
        const snapshot = (): { collapsed: boolean; overlay: boolean } => ({
            collapsed: state.collapsed(),
            overlay: state.overlay()
        });

        expect(snapshot()).toStrictEqual({ collapsed: true, overlay: false });

        state.toggleCollapsed();

        expect(snapshot()).toStrictEqual({ collapsed: false, overlay: true });
        expect(localStorage.getItem(NAV_COLLAPSED_STORAGE_KEY)).toBe("false");

        state.closeOverlay();

        expect(snapshot()).toStrictEqual({ collapsed: true, overlay: false });
    });

    it("follows the screen width: the remembered state from md up, collapsed again below it", () => {
        expect.hasAssertions();

        const screen = new FakeScreen(false);
        const state = createState(screen);
        state.toggleCollapsed();
        screen.resize(true);

        expect(state.collapsed()).toBe(false);
        expect(state.overlay()).toBe(false);

        screen.resize(false);

        expect(state.collapsed()).toBe(true);
    });
});
