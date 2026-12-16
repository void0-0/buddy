import { ChangeDetectionStrategy, Component, input } from "@angular/core";

/**
 * A section of the design page: a small bold title followed by a thin rule on the same line, then the projected
 * samples. Its `sectionId` is the id of the section (and of its title, which labels it).
 */
@Component({
    selector: "buddy-design-section",
    templateUrl: "./design-section.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        "[attr.aria-labelledby]": "sectionId() + '-title'",
        "[id]": "sectionId()",
        class: "flex scroll-mt-6 flex-col gap-6",
        role: "region"
    }
})
export class DesignSectionComponent {
    /** The anchor of the section (`buttons`), unique on the page. */
    public readonly sectionId = input.required<string>();
    /** Already translated. */
    public readonly title = input.required<string>();
}
