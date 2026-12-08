import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import type { OpenAPIObject } from "@nestjs/swagger";
import { isDefined } from "@recursyve/nice-ts-utils";
import { describe, expect, it } from "vitest";

import { AppModule } from "./app.module";
import { createOpenApiDocument } from "./common/openapi/create-openapi-document";
import { configureApp } from "./configure-app";

const HTTP_METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"] as const;

/** A readable verb-noun camelCase name, such as `listHouseholds` or `updateBudgetMonthLine`. */
const OPERATION_ID_PATTERN = /^[a-z]+(?:[A-Z][a-z0-9]*)+$/;

interface DocumentedOperation {
    readonly operation: string;
    readonly operationId: string | undefined;
}

/** Builds the document of the real application, in preview mode like `generate:openapi` (no database needed). */
async function createAppDocument(): Promise<OpenAPIObject> {
    // NestJS types its options as a class but documents (and reads) plain objects.
    // oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment
    const app = await NestFactory.create(AppModule, { logger: false, preview: true });
    configureApp(app);
    const document = createOpenApiDocument(app);
    await app.close();

    return document;
}

/**
 * Whether a route declared its own `operationId`: NestJS falls back to `<Controller>_<method>` when a route has no
 * `@ApiOperation({ operationId })`, which is neither camelCase nor free of `Controller`.
 */
function isExplicitOperationId(operationId: string | undefined): boolean {
    return isDefined(operationId) && OPERATION_ID_PATTERN.test(operationId) && !operationId.includes("Controller");
}

/** Every operation of the document, as `METHOD /path`, with its `operationId`. */
function listOperations(document: OpenAPIObject): DocumentedOperation[] {
    return Object.entries(document.paths).flatMap(([path, item]) =>
        HTTP_METHODS.flatMap((method) => {
            const operation = item[method];
            return isDefined(operation)
                ? [{ operation: `${method.toUpperCase()} ${path}`, operationId: operation.operationId }]
                : [];
        })
    );
}

describe("the OpenAPI document of the application", () => {
    it("gives every operation an explicit, camelCase and unique operationId", async () => {
        expect.hasAssertions();

        const operations = listOperations(await createAppDocument());
        const ids = operations.map(({ operationId }) => operationId);

        expect(operations.length).toBeGreaterThan(0);
        expect(operations.filter(({ operationId }) => !isExplicitOperationId(operationId))).toStrictEqual([]);
        expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toStrictEqual([]);
    });
});
