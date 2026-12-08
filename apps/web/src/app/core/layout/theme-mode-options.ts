import type { ThemeMode } from "../theme/theme.service";

/** The mode choices, with their icon (registered by the components that show them) and label key. */
export const THEME_MODE_OPTIONS: readonly {
    readonly icon: string;
    readonly labelKey: string;
    readonly mode: ThemeMode;
}[] = [
    { icon: "lucideMonitor", labelKey: "preferences.mode.system", mode: "system" },
    { icon: "lucideSun", labelKey: "preferences.mode.light", mode: "light" },
    { icon: "lucideMoon", labelKey: "preferences.mode.dark", mode: "dark" }
];
