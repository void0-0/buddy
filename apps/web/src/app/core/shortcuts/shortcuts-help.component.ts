import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { HlmDialogImports } from "@spartan-ng/helm/dialog";

import { KeyboardShortcuts, SHORTCUTS_HELP_KEY } from "./keyboard-shortcuts.service";

/** The shortcuts help dialog, opened with `?`. */
@Component({
    selector: "buddy-shortcuts-help",
    imports: [HlmDialogImports, TranslocoPipe],
    templateUrl: "./shortcuts-help.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShortcutsHelpComponent {
    protected readonly shortcuts = inject(KeyboardShortcuts);

    protected readonly helpKey = SHORTCUTS_HELP_KEY;
    protected readonly state = computed(() => (this.shortcuts.helpOpen() ? "open" : "closed"));
}
