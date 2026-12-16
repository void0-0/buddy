import type { ToastClassnames } from "@spartan-ng/brain/sonner";

/**
 * Each toast type in its feedback color, like the banners of the same tone: the tint over the popover surface (opaque,
 * so the page never shows through), a colored border and a colored icon. Green for a success, the info blue for
 * information, the warning and error colors for the others. Written out in full so Tailwind finds every class.
 */
export const TOAST_CLASSES: ToastClassnames = {
    error: "bg-[color-mix(in_oklab,var(--destructive)_22%,var(--popover))]! border-destructive/60! [&_[data-icon]]:text-destructive",
    info: "bg-[color-mix(in_oklab,var(--info)_22%,var(--popover))]! border-info/60! [&_[data-icon]]:text-info",
    success:
        "bg-[color-mix(in_oklab,var(--success)_22%,var(--popover))]! border-success/60! [&_[data-icon]]:text-success",
    warning:
        "bg-[color-mix(in_oklab,var(--warning)_22%,var(--popover))]! border-warning/60! [&_[data-icon]]:text-warning"
};
