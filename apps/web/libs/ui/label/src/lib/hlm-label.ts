import { booleanAttribute, Directive, input } from "@angular/core";
import { BrnLabel } from "@spartan-ng/brain/label";
import { classes } from "@spartan-ng/helm/utils";

@Directive({
    selector: "[hlmLabel]",
    exportAs: "hlmLabel",
    hostDirectives: [{ directive: BrnLabel, inputs: ["id", "for"] }],
    host: { "data-slot": "label", "[attr.data-required]": "required() ? 'true' : null" }
})
export class HlmLabel {
    /** Marks the labelled field as required: a discreet asterisk follows the text (decorative, not read aloud). */
    public readonly required = input(false, { transform: booleanAttribute });

    constructor() {
        classes(
            () =>
                "gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed data-[required=true]:after:ms-0.5 data-[required=true]:after:text-destructive/70 data-[required=true]:after:content-['*']"
        );
    }
}
