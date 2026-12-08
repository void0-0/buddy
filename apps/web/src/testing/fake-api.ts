import type { Provider } from "@angular/core";
import { Api } from "@buddy/api-client";
import { vi } from "vitest";
import type { Mock } from "vitest";

/** `Api.invoke` replaced by a mock that answers with the handler registered for the called function. */
export interface FakeApi {
    readonly handlers: FakeApiHandlers;
    readonly invoke: Mock<(fn: unknown, params?: unknown) => Promise<unknown>>;
}

/** The generated client functions a fake answers, keyed by the function itself. */
export type FakeApiHandlers = Map<unknown, (params: unknown) => unknown>;

export function createFakeApi(): FakeApi {
    const handlers: FakeApiHandlers = new Map();
    const invoke = vi.fn<(fn: unknown, params?: unknown) => Promise<unknown>>(async (fn, params) => {
        const handler = handlers.get(fn);
        if (handler === undefined) {
            throw new Error("No fake handler for this API function");
        }
        return Promise.resolve(handler(params));
    });
    return { handlers, invoke };
}

/** Provides a {@link FakeApi} in place of the generated `Api` service. */
export function provideFakeApi(fake: FakeApi): Provider {
    return { provide: Api, useValue: { invoke: fake.invoke } };
}
