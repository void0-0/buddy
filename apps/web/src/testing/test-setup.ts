/**
 * Global setup of the web specs (`setupFiles` of the unit-test builder). jsdom has no `ResizeObserver`, which the
 * overlays (dialogs, selects) observe: a no-op stand-in keeps them quiet.
 */
class ResizeObserverStub {
    public disconnect(): void {
        // Nothing is observed.
    }

    public observe(): void {
        // jsdom lays nothing out: there is never a size to report.
    }

    public unobserve(): void {
        // Nothing is observed.
    }
}

if (!("ResizeObserver" in globalThis)) {
    Object.defineProperty(globalThis, "ResizeObserver", {
        configurable: true,
        value: ResizeObserverStub,
        writable: true
    });
}
