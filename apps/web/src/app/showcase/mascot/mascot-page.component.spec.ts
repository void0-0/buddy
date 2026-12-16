import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { translocoTesting } from "../../../testing/transloco-testing";
import { BUDOU_STATES } from "../../core/budou/budou.component";
import { MascotPageComponent } from "./mascot-page.component";

describe("the mascot page", () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [translocoTesting()], providers: [provideRouter([])] });
        // jsdom implements neither media playback, nor the Web Animations API, nor media queries.
        Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn<() => void>() });
        vi.stubGlobal(
            "matchMedia",
            vi.fn(() => ({ matches: false }))
        );
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        Reflect.deleteProperty(HTMLElement.prototype, "animate");
    });

    async function render(): Promise<ComponentFixture<MascotPageComponent>> {
        const fixture = TestBed.createComponent(MascotPageComponent);
        await fixture.whenStable();
        return fixture;
    }

    function host(fixture: ComponentFixture<MascotPageComponent>): HTMLElement {
        return fixture.nativeElement as HTMLElement;
    }

    async function clickBudou(fixture: ComponentFixture<MascotPageComponent>): Promise<void> {
        required(
            host(fixture).querySelector<HTMLButtonElement>('[data-testid="mascot-scene"]'),
            "the scene button"
        ).click();
        await fixture.whenStable();
    }

    it("says meow, out loud, when Budou is clicked", async () => {
        expect.hasAssertions();

        const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
        const fixture = await render();

        expect(host(fixture).querySelector('[data-testid="mascot-meow"]')).toBeNull();

        await clickBudou(fixture);

        expect(host(fixture).querySelector('[data-testid="mascot-meow"]')?.textContent.trim()).toBe("Meow!");
        expect(play).toHaveBeenCalledTimes(1);
    });

    it("still shows the bubble when the sound cannot play", async () => {
        expect.hasAssertions();

        vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new Error("NotAllowedError"));
        const fixture = await render();

        await clickBudou(fixture);
        await clickBudou(fixture);

        expect(host(fixture).querySelectorAll('[data-testid="mascot-meow"]')).toHaveLength(1);
    });

    it("shows every mood, and pauses their animations on demand", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const moods = host(fixture).querySelectorAll('[data-testid="mascot-mood"]');

        expect(moods).toHaveLength(BUDOU_STATES.length);
        expect(host(fixture).classList).not.toContain("budou-paused");

        required(
            host(fixture).querySelector<HTMLButtonElement>('[data-testid="mascot-pause"]'),
            "the pause button"
        ).click();
        await fixture.whenStable();

        expect(host(fixture).classList).toContain("budou-paused");
    });
});
