import { DOCUMENT } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from "@angular/core";
import type { ElementRef } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucidePause, lucidePlay } from "@ng-icons/lucide";
import { isDefined } from "@recursyve/nice-ts-utils";
import { HlmButton } from "@spartan-ng/helm/button";

import { BUDOU_STATES, BudouComponent } from "../../core/budou/budou.component";
import { BudouPlayArtComponent } from "./budou-play-art.component";

/**
 * Budou's meows (royalty-free recordings from BigSoundBank.com), one picked at random on each click, never the same
 * twice in a row. A file that cannot play only silences him: the bubble still says it.
 */
export const MEOW_SOUND_URLS = [
    "budou/meow-1.mp3",
    "budou/meow-2.mp3",
    "budou/meow-3.mp3",
    "budou/meow-4.mp3",
    "budou/meow-5.mp3"
] as const;

/** The little jump Budou makes when he meows. */
const JUMP_KEYFRAMES: Keyframe[] = [
    { transform: "translateY(0)" },
    { transform: "translateY(-6%)" },
    { transform: "translateY(0)" }
];
const JUMP_DURATION_MS = 360;

/**
 * The hidden `/mascot` page, an easter egg reached only by its URL: Budou plays with a ball of yarn, says "Meow!" (with
 * a sound) when clicked, and shows each of his moods. Outside the shell, so it works without a household.
 */
@Component({
    selector: "buddy-mascot-page",
    imports: [BudouComponent, BudouPlayArtComponent, HlmButton, NgIcon, RouterLink, TranslocoPipe],
    templateUrl: "./mascot-page.component.html",
    styleUrl: "./mascot-page.component.css",
    providers: [provideIcons({ lucidePause, lucidePlay })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { "[class.budou-paused]": "paused()", class: "flex min-h-dvh bg-background text-foreground" }
})
export class MascotPageComponent {
    private readonly window = inject(DOCUMENT).defaultView;
    private readonly scene = viewChild.required<ElementRef<HTMLElement>>("scene");
    private readonly sounds = new Map<string, HTMLAudioElement>();
    private lastSound: HTMLAudioElement | undefined;

    protected readonly states = BUDOU_STATES;
    protected readonly paused = signal(false);
    private readonly meows = signal(0);
    /** One key per meow: a new key renders a new bubble, so its animation starts again on every click. */
    protected readonly meowKeys = computed(() => (this.meows() === 0 ? [] : [this.meows()]));

    protected meow(): void {
        this.meows.update((count) => count + 1);
        void this.playMeowSound();
        if (this.window?.matchMedia("(prefers-reduced-motion: reduce)").matches !== true) {
            this.scene().nativeElement.animate(JUMP_KEYFRAMES, { duration: JUMP_DURATION_MS, easing: "ease-out" });
        }
    }

    protected togglePaused(): void {
        this.paused.update((paused) => !paused);
    }

    /** Plays a random meow, other than the last one, which it stops: rapid clicks never stack sounds. */
    private async playMeowSound(): Promise<void> {
        const candidates = MEOW_SOUND_URLS.filter((url) => this.sounds.get(url) !== this.lastSound);
        const url = candidates[Math.floor(Math.random() * candidates.length)] ?? MEOW_SOUND_URLS[0];
        let sound = this.sounds.get(url);
        if (!isDefined(sound)) {
            sound = new Audio(url);
            this.sounds.set(url, sound);
        }
        this.lastSound?.pause();
        this.lastSound = sound;
        try {
            sound.currentTime = 0;
            await sound.play();
        } catch {
            // The file is missing or the browser refused to play it: Budou meows silently, the bubble still shows.
        }
    }
}
