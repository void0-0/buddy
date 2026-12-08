import "reflect-metadata";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { AppModule } from "./app.module";
import { createOpenApiDocument } from "./common/openapi/create-openapi-document";
import { configureApp } from "./configure-app";

/**
 * Writes the OpenAPI document to the path given as first argument (`openapi.json` by default). The application runs
 * in preview mode: modules and controllers are scanned, but no provider is instantiated, so neither the environment
 * nor the database is needed.
 */
async function generate(): Promise<void> {
    // NestJS types its options as a class but documents (and reads) plain objects.
    // oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment
    const app = await NestFactory.create(AppModule, { logger: ["error"], preview: true });
    configureApp(app);

    const output = resolve(process.argv[2] ?? "openapi.json");
    await writeFile(output, `${JSON.stringify(createOpenApiDocument(app), null, 4)}\n`);
    Logger.log(`OpenAPI document written to ${output}`, "OpenAPI");
}

void generate();
