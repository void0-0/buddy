import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { HlmInput } from "@spartan-ng/helm/input";
import { describe, expect, it } from "vitest";

import { required } from "../../../../testing/dom";
import { FloatingFieldComponent } from "./floating-field.component";

@Component({
    selector: "buddy-floating-field-host",
    imports: [FloatingFieldComponent, HlmInput],
    template: `
        <buddy-floating-field for="name" label="Name" [required]="required()" [floated]="floated()">
            <input hlmInput id="name" placeholder="Ex: Rent" />
        </buddy-floating-field>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush
})
class FloatingFieldHostComponent {
    public readonly floated = signal(false);
    public readonly required = signal(false);
}

describe("the floating field", () => {
    async function render(): Promise<ComponentFixture<FloatingFieldHostComponent>> {
        const fixture = TestBed.createComponent(FloatingFieldHostComponent);
        await fixture.whenStable();
        return fixture;
    }

    function label(fixture: ComponentFixture<FloatingFieldHostComponent>): HTMLLabelElement {
        return required(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLLabelElement>('[data-testid="floating-label"]'),
            "floating label"
        );
    }

    function container(fixture: ComponentFixture<FloatingFieldHostComponent>): HTMLElement {
        return required(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>("[data-floating-field]"),
            "floating field container"
        );
    }

    it("labels its control, in a field group", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const host = required((fixture.nativeElement as HTMLElement).querySelector("buddy-floating-field"), "field");

        expect(label(fixture).htmlFor).toBe("name");
        expect(label(fixture).textContent.trim()).toBe("Name");
        expect(host.getAttribute("role")).toBe("group");
        expect(container(fixture).querySelector("input#name")).not.toBeNull();
    });

    it("shows the required asterisk only when required", async () => {
        expect.hasAssertions();

        const fixture = await render();

        expect(label(fixture).dataset["required"]).toBeUndefined();

        fixture.componentInstance.required.set(true);
        await fixture.whenStable();

        expect(label(fixture).dataset["required"]).toBe("true");
        expect(label(fixture).className).toContain("after:content-['*']");
    });

    it("moves the label up on focus, once the input has a value, or when floated", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const classes = label(fixture).className;

        expect(classes).toContain("group-focus-within/floating-field:top-1");
        expect(classes).toContain("group-has-[input:not(:placeholder-shown)]/floating-field:top-1");
        expect(container(fixture).dataset["floated"]).toBeUndefined();

        fixture.componentInstance.floated.set(true);
        await fixture.whenStable();

        expect(container(fixture).dataset["floated"]).toBe("true");
        expect(classes).toContain("group-data-[floated=true]/floating-field:top-1");
    });
});
